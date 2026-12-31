import { ChannelTypeEnum } from "@/constants/channels";
import { connectDB } from "@/lib/db/mongodb";
import { decrypt, encrypt } from "@/lib/encryption";
import { ScheduledPost, UserChannel } from "@/lib/models";
import { refreshOauthToken } from "@/lib/social-oauth";
import {
  getAppBaseUrl,
  getResolvedOAuthForType,
} from "@/lib/social-oauth/config";
import { normalizeVideoDownloadUrl } from "@/lib/media-url";
import type { ImageObject } from "@/types/post.type";

export interface PublishResult {
  published: boolean;
  skipped?: boolean;
  demo?: boolean;
  provider?: string;
  publishedUrl?: string | null;
  reason?: string;
  error?: string;
}

const LINKEDIN_API_VERSION = process.env.LINKEDIN_API_VERSION || "202604";

// In-process guards so overlapping scheduler ticks / clicks don't double-publish
declare global {
  var __socialPublisherRunning: boolean | undefined;
  var __socialActivePostIds: Set<string> | undefined;
}

const activePostIds =
  global.__socialActivePostIds ?? (global.__socialActivePostIds = new Set());

export async function publishPostById(
  postId: string,
  options?: { userId?: string; allowAnyUnpublishedStatus?: boolean }
): Promise<PublishResult> {
  if (activePostIds.has(postId)) {
    return { published: false, skipped: true, reason: "already_publishing" };
  }
  activePostIds.add(postId);
  try {
    return await publishPostByIdInternal(postId, options);
  } finally {
    activePostIds.delete(postId);
  }
}

async function publishPostByIdInternal(
  postId: string,
  options?: { userId?: string; allowAnyUnpublishedStatus?: boolean }
): Promise<PublishResult> {
  await connectDB();

  const filter: Record<string, unknown> = { _id: postId };
  if (options?.userId) filter.user_id = options.userId;
  if (options?.allowAnyUnpublishedStatus) {
    filter.status = { $ne: "published" };
  } else {
    filter.status = "queue";
  }

  const doc = await ScheduledPost.findOne(filter)
    .populate({
      path: "user_channel_id",
      select:
        "+access_token +refresh_token handle profile_image profile_url channel_type_id provider_account_id token_expires_at is_demo",
      populate: {
        path: "channel_type_id",
        select: "type name color character_limit",
      },
    })
    .lean();

  if (!doc) {
    return { published: false, skipped: true, reason: "post_not_found" };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const uc = doc.user_channel_id as any;
  if (!uc) {
    await markPostFailed(postId, "Connected channel not found");
    return { published: false, error: "Connected channel not found" };
  }

  if (uc.is_demo) {
    await markPostPublished(postId, null);
    return {
      published: true,
      demo: true,
      provider: uc.channel_type_id?.type,
      publishedUrl: null,
    };
  }

  const ct = uc.channel_type_id;
  const providerType = ct?.type as ChannelTypeEnum | undefined;
  if (!providerType) {
    await markPostFailed(postId, "Channel type not found");
    return { published: false, error: "Channel type not found" };
  }

  const accessToken = decrypt(uc.access_token);
  const refreshToken = decrypt(uc.refresh_token);
  const tokenExpiresAt = uc.token_expires_at
    ? new Date(uc.token_expires_at).getTime()
    : null;

  if (!accessToken) {
    const msg = `Missing access token for ${providerType}. Please reconnect the channel.`;
    await markPostFailed(postId, msg);
    return { published: false, error: msg };
  }

  let currentAccessToken = accessToken;

  const shouldRefresh =
    Boolean(refreshToken) &&
    tokenExpiresAt !== null &&
    tokenExpiresAt <= Date.now();

  if (shouldRefresh && refreshToken) {
    try {
      const appUrl = await getAppBaseUrl();
      const resolvedOAuth =
        providerType === ChannelTypeEnum.BLUESKY
          ? null
          : await getResolvedOAuthForType(providerType);
      const refreshed = await refreshOauthToken(
        providerType,
        refreshToken,
        `${appUrl}/api/channel/callback`,
        resolvedOAuth?.config
      );
      await saveRefreshedToken(
        uc._id.toString(),
        refreshed.accessToken,
        refreshed.refreshToken ?? refreshToken,
        refreshed.expiresAt
      );
      currentAccessToken = refreshed.accessToken;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to refresh access token";
      await markPostFailed(postId, msg);
      return { published: false, error: msg };
    }
  }

  try {
    let publishedUrl: string | null = null;
    const images: ImageObject[] = Array.isArray(doc.images) ? doc.images : [];

    if (providerType === ChannelTypeEnum.TWITTER) {
      publishedUrl = await publishToTwitter({
        accessToken: currentAccessToken,
        content: doc.content,
        handle: uc.handle,
        images,
      });
    } else if (providerType === ChannelTypeEnum.LINKEDIN) {
      publishedUrl = await publishToLinkedIn({
        accessToken: currentAccessToken,
        text: doc.content,
        authorId: uc.provider_account_id,
        isOrganization: uc.account_type === "organization",
        images,
      });
    } else if (providerType === ChannelTypeEnum.BLUESKY) {
      publishedUrl = await publishToBluesky({
        accessToken: currentAccessToken,
        did: uc.provider_account_id,
        handle: uc.handle,
        content: doc.content,
      });
    } else if (providerType === ChannelTypeEnum.THREADS) {
      publishedUrl = await publishToThreads({
        accessToken: currentAccessToken,
        userId: uc.provider_account_id,
        content: doc.content,
        images,
      });
    } else if (providerType === ChannelTypeEnum.FACEBOOK) {
      publishedUrl = await publishToFacebook({
        accessToken: currentAccessToken,
        content: doc.content,
        images,
      });
    } else if (providerType === ChannelTypeEnum.INSTAGRAM) {
      publishedUrl = await publishToInstagram({
        accessToken: currentAccessToken,
        userId: uc.provider_account_id,
        content: doc.content,
        images,
      });
    } else if (providerType === ChannelTypeEnum.YOUTUBE) {
      publishedUrl = await publishToYouTube({
        accessToken: currentAccessToken,
        content: doc.content,
        videoUrl: doc.video_url ?? null,
      });
    } else {
      throw new Error(
        `Publishing for ${providerType} requires additional media/video setup.`
      );
    }

    await markPostPublished(postId, publishedUrl);
    return {
      published: true,
      provider: providerType,
      publishedUrl,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`Failed to publish post ${postId} (${providerType}):`, error);
    await markPostFailed(postId, message);
    return { published: false, provider: providerType, error: message };
  }
}

export async function processDueScheduledPosts() {
  if (global.__socialPublisherRunning) {
    return { skipped: true, processed: 0, published: 0, failed: 0 };
  }

  global.__socialPublisherRunning = true;
  let processed = 0;
  let published = 0;
  let failed = 0;
  const results: Array<{ id: string } & PublishResult> = [];

  try {
    await connectDB();
    const now = new Date();
    const duePosts = await ScheduledPost.find({
      status: "queue",
      scheduled_at: { $lte: now },
    })
      .select("_id")
      .sort({ scheduled_at: 1 })
      .limit(20)
      .lean();

    for (const post of duePosts) {
      processed += 1;
      const res = await publishPostById(post._id.toString());
      results.push({ id: post._id.toString(), ...res });
      if (res.published) {
        published += 1;
      } else if (!res.skipped) {
        failed += 1;
      }
    }

    return { processed, published, failed, results };
  } finally {
    global.__socialPublisherRunning = false;
  }
}

async function publishToTwitter({
  accessToken,
  content,
  handle,
  images,
}: {
  accessToken: string;
  content: string;
  handle?: string | null;
  images?: ImageObject[];
}) {
  const mediaIds = images?.length
    ? await uploadImagesToTwitter({ accessToken, images })
    : [];

  const response = await fetch("https://api.x.com/2/tweets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: content,
      ...(mediaIds.length > 0 ? { media: { media_ids: mediaIds } } : {}),
    }),
  });

  const responseText = await response.text();
  if (!response.ok) {
    throw new Error(`Failed to publish to Twitter: ${responseText}`);
  }

  const data = safeJsonParse(responseText);
  const postId = data?.data?.id;
  if (!postId) throw new Error("Failed to get post ID from Twitter response");

  return handle ? `https://x.com/${handle}/status/${postId}` : null;
}

async function uploadImagesToTwitter({
  accessToken,
  images,
}: {
  accessToken: string;
  images: ImageObject[];
}) {
  const mediaIds: string[] = [];

  for (const image of images) {
    const fileResponse = await fetch(image.url);
    if (!fileResponse.ok) throw new Error("Failed to fetch image");

    const bytes = await fileResponse.arrayBuffer();
    const contentType = fileResponse.headers
      .get("content-type")
      ?.split(";")[0]
      .trim();
    const pathname = new URL(image.url).pathname.toLowerCase();
    const mediaType =
      contentType &&
      contentType !== "binary/octet-stream" &&
      contentType !== "application/octet-stream"
        ? contentType
        : pathname.endsWith(".png")
        ? "image/png"
        : pathname.endsWith(".webp")
        ? "image/webp"
        : "image/jpeg";

    const formData = new FormData();
    formData.append("media", new Blob([bytes], { type: mediaType }));
    formData.append("media_category", "tweet_image");
    formData.append("media_type", mediaType);

    const uploadRes = await fetch("https://api.x.com/2/media/upload", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: formData,
    });
    const text = await uploadRes.text();
    if (!uploadRes.ok) {
      throw new Error(`Failed to upload media to Twitter: ${text}`);
    }
    const data = safeJsonParse(text);
    const mediaId = data?.data?.id || data?.data?.media_key;
    if (!mediaId) {
      throw new Error("Failed to get media ID from Twitter response");
    }
    mediaIds.push(mediaId);
  }
  return mediaIds;
}

async function publishToLinkedIn({
  accessToken,
  text,
  authorId,
  isOrganization = false,
  images,
}: {
  accessToken: string;
  text: string;
  authorId?: string | null;
  isOrganization?: boolean;
  images?: ImageObject[];
}) {
  if (!authorId) throw new Error("Missing LinkedIn provider account id.");
  const authorUrn = isOrganization
    ? `urn:li:organization:${authorId}`
    : `urn:li:person:${authorId}`;
  const imageUrn = images?.[0]?.url
    ? await uploadLinkedInImage({
        accessToken,
        authorUrn,
        imageUrl: images[0].url,
      })
    : null;

  const body: Record<string, unknown> = {
    author: authorUrn,
    commentary: text,
    visibility: "PUBLIC",
    distribution: {
      feedDistribution: "MAIN_FEED",
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: "PUBLISHED",
    isReshareDisabledByAuthor: false,
  };

  if (imageUrn) {
    body.content = { media: { id: imageUrn } };
  }

  const response = await fetch("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
      "Linkedin-Version": LINKEDIN_API_VERSION,
    },
    body: JSON.stringify(body),
  });

  const responseText = await response.text();
  const data = safeJsonParse(responseText);

  if (!response.ok) {
    // Fallback to v2/ugcPosts when REST API rejects version header
    if (
      !imageUrn &&
      (response.status === 426 ||
        String(data?.code || "").includes("NONEXISTENT_VERSION"))
    ) {
      return publishToLinkedInUgcFallback({ accessToken, text, authorUrn });
    }
    throw new Error(
      data?.message || `Failed to publish to LinkedIn (${response.status}): ${responseText}`
    );
  }

  const restliId = response.headers.get("x-restli-id") || data?.id || null;
  return restliId
    ? `https://www.linkedin.com/feed/update/${encodeURIComponent(restliId)}`
    : null;
}

async function publishToLinkedInUgcFallback({
  accessToken,
  text,
  authorUrn,
}: {
  accessToken: string;
  text: string;
  authorUrn: string;
}) {
  const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify({
      author: authorUrn,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text },
          shareMediaCategory: "NONE",
        },
      },
      visibility: {
        "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
      },
    }),
  });
  const responseText = await res.text();
  const data = safeJsonParse(responseText);
  if (!res.ok) {
    throw new Error(
      data?.message || `LinkedIn fallback publish failed (${res.status}): ${responseText}`
    );
  }
  const id = res.headers.get("x-restli-id") || data?.id || null;
  return id ? `https://www.linkedin.com/feed/update/${encodeURIComponent(id)}` : null;
}

async function uploadLinkedInImage({
  accessToken,
  authorUrn,
  imageUrl,
}: {
  accessToken: string;
  authorUrn: string;
  imageUrl: string;
}) {
  const initResponse = await fetch(
    "https://api.linkedin.com/rest/images?action=initializeUpload",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
        "Linkedin-Version": LINKEDIN_API_VERSION,
      },
      body: JSON.stringify({
        initializeUploadRequest: { owner: authorUrn },
      }),
    }
  );
  const initData = safeJsonParse(await initResponse.text());
  if (!initResponse.ok) {
    throw new Error(
      initData?.message || "Failed to initialize LinkedIn image upload."
    );
  }
  const uploadUrl = initData?.value?.uploadUrl;
  const imageUrn = initData?.value?.image;
  if (!uploadUrl || !imageUrn) {
    throw new Error("LinkedIn image upload did not return an upload URL.");
  }
  const imageResponse = await fetch(imageUrl);
  if (!imageResponse.ok) {
    throw new Error("Failed to fetch image for LinkedIn upload.");
  }
  const contentType = imageResponse.headers.get("content-type") || "image/jpeg";
  const imageBuffer = await imageResponse.arrayBuffer();
  const uploadResponse = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: imageBuffer,
  });
  if (!uploadResponse.ok) {
    throw new Error("Failed to upload image to LinkedIn.");
  }
  return imageUrn as string;
}

async function publishToBluesky({
  accessToken,
  did,
  handle,
  content,
}: {
  accessToken: string;
  did?: string | null;
  handle?: string | null;
  content: string;
}) {
  if (!did) throw new Error("Bluesky account DID is missing");

  const res = await fetch(
    "https://bsky.social/xrpc/com.atproto.repo.createRecord",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        repo: did,
        collection: "app.bsky.feed.post",
        record: {
          $type: "app.bsky.feed.post",
          text: content.slice(0, 300),
          createdAt: new Date().toISOString(),
        },
      }),
    }
  );
  const data = await res.json();
  if (!res.ok || !data?.uri) {
    throw new Error(data?.message || "Failed to publish to Bluesky");
  }
  const rkey = String(data.uri).split("/").pop();
  return handle && rkey
    ? `https://bsky.app/profile/${handle}/post/${rkey}`
    : null;
}

async function publishToThreads({
  accessToken,
  userId,
  content,
  images,
}: {
  accessToken: string;
  userId?: string | null;
  content: string;
  images?: ImageObject[];
}) {
  if (!userId) throw new Error("Threads user ID is missing");

  const createBody = new URLSearchParams({
    media_type: images?.length ? "IMAGE" : "TEXT",
    text: content,
    access_token: accessToken,
  });
  if (images?.[0]?.url) createBody.set("image_url", images[0].url);

  const createRes = await fetch(
    `https://graph.threads.net/v1.0/${encodeURIComponent(userId)}/threads`,
    { method: "POST", body: createBody }
  );
  const createData = await createRes.json();
  if (!createRes.ok || !createData?.id) {
    throw new Error(
      createData?.error?.message || "Failed to create Threads post container"
    );
  }

  const publishRes = await fetch(
    `https://graph.threads.net/v1.0/${encodeURIComponent(userId)}/threads_publish`,
    {
      method: "POST",
      body: new URLSearchParams({
        creation_id: createData.id,
        access_token: accessToken,
      }),
    }
  );
  const publishData = await publishRes.json();
  if (!publishRes.ok || !publishData?.id) {
    throw new Error(
      publishData?.error?.message || "Failed to publish Threads post"
    );
  }
  return `https://www.threads.net/post/${publishData.id}`;
}

async function publishToFacebook({
  accessToken,
  content,
  images,
}: {
  accessToken: string;
  content: string;
  images?: ImageObject[];
}) {
  const pagesRes = await fetch(
    `https://graph.facebook.com/v21.0/me/accounts?access_token=${encodeURIComponent(
      accessToken
    )}`
  );
  const pagesData = await pagesRes.json();
  const page = Array.isArray(pagesData?.data) ? pagesData.data[0] : null;
  if (!page?.id || !page?.access_token) {
    throw new Error(
      "No Facebook Page found. Connect an account that manages a Facebook Page."
    );
  }

  const endpoint = images?.[0]?.url
    ? `https://graph.facebook.com/v21.0/${page.id}/photos`
    : `https://graph.facebook.com/v21.0/${page.id}/feed`;

  const body = new URLSearchParams({ access_token: page.access_token });
  if (images?.[0]?.url) {
    body.set("url", images[0].url);
    body.set("caption", content);
  } else {
    body.set("message", content);
  }

  const postRes = await fetch(endpoint, { method: "POST", body });
  const postData = await postRes.json();
  if (!postRes.ok || !postData?.id) {
    throw new Error(
      postData?.error?.message || "Failed to publish to Facebook Page"
    );
  }
  return `https://www.facebook.com/${postData.id}`;
}

async function publishToInstagram({
  accessToken,
  userId,
  content,
  images,
}: {
  accessToken: string;
  userId?: string | null;
  content: string;
  images?: ImageObject[];
}) {
  if (!userId) throw new Error("Instagram account ID is missing");
  if (!images?.[0]?.url) {
    throw new Error("Instagram requires an image URL to publish a post.");
  }

  const containerRes = await fetch(
    `https://graph.instagram.com/v21.0/${encodeURIComponent(userId)}/media`,
    {
      method: "POST",
      body: new URLSearchParams({
        image_url: images[0].url,
        caption: content,
        access_token: accessToken,
      }),
    }
  );
  const containerData = await containerRes.json();
  if (!containerRes.ok || !containerData?.id) {
    throw new Error(
      containerData?.error?.message || "Failed to create Instagram media container"
    );
  }

  const publishRes = await fetch(
    `https://graph.instagram.com/v21.0/${encodeURIComponent(
      userId
    )}/media_publish`,
    {
      method: "POST",
      body: new URLSearchParams({
        creation_id: containerData.id,
        access_token: accessToken,
      }),
    }
  );
  const publishData = await publishRes.json();
  if (!publishRes.ok || !publishData?.id) {
    throw new Error(
      publishData?.error?.message || "Failed to publish Instagram post"
    );
  }
  return `https://www.instagram.com/p/${publishData.id}`;
}

const MAX_YOUTUBE_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB safety cap

async function publishToYouTube({
  accessToken,
  content,
  videoUrl,
}: {
  accessToken: string;
  content: string;
  videoUrl?: string | null;
}) {
  if (!videoUrl || !videoUrl.trim()) {
    throw new Error(
      "YouTube Shorts requires a Video URL (direct .mp4/.mov or public Google Drive link). Text-only YouTube Community Posts API is still in limited pilot."
    );
  }

  const downloadUrl = normalizeVideoDownloadUrl(videoUrl);
  const videoRes = await fetch(downloadUrl, { redirect: "follow" });
  if (!videoRes.ok) {
    throw new Error(
      `Failed to download video from URL (${videoRes.status}). Make sure the link is public.`
    );
  }

  const rawContentType =
    videoRes.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ||
    "";
  if (rawContentType.includes("text/html")) {
    throw new Error(
      "Video URL returned an HTML page instead of a video file. Use a direct .mp4/.mov link or make sure the Google Drive file is set to 'Anyone with the link'."
    );
  }

  const contentLengthHeader = Number(videoRes.headers.get("content-length") || 0);
  if (contentLengthHeader > MAX_YOUTUBE_VIDEO_BYTES) {
    throw new Error(
      "Video file is larger than 100 MB. Please use a smaller Short video."
    );
  }

  const videoBytes = await videoRes.arrayBuffer();
  if (videoBytes.byteLength === 0) {
    throw new Error("Downloaded video file is empty.");
  }
  if (videoBytes.byteLength > MAX_YOUTUBE_VIDEO_BYTES) {
    throw new Error(
      "Video file is larger than 100 MB. Please use a smaller Short video."
    );
  }

  const videoMimeType = rawContentType.startsWith("video/")
    ? rawContentType
    : "video/mp4";

  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const title = (lines[0] || "Short Video").slice(0, 100);
  const description = content.trim().slice(0, 5000);

  const initPayload = {
    snippet: {
      title,
      description,
      categoryId: "22",
    },
    status: {
      privacyStatus: "public",
      selfDeclaredMadeForKids: false,
    },
    paidProductPlacementDetails: {
      hasPaidProductPlacement: false,
    },
  };

  let initRes = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status,paidProductPlacementDetails",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Length": String(videoBytes.byteLength),
        "X-Upload-Content-Type": videoMimeType,
      },
      body: JSON.stringify(initPayload),
    }
  );

  // Fallback if paidProductPlacementDetails part is rejected
  if (initRes.status === 400) {
    const errText = await initRes.clone().text();
    if (errText.toLowerCase().includes("paidproductplacement")) {
      initRes = await fetch(
        "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json; charset=UTF-8",
            "X-Upload-Content-Length": String(videoBytes.byteLength),
            "X-Upload-Content-Type": videoMimeType,
          },
          body: JSON.stringify({
            snippet: initPayload.snippet,
            status: initPayload.status,
          }),
        }
      );
    }
  }

  if (!initRes.ok) {
    const errText = await initRes.text();
    const errData = safeJsonParse(errText);
    const reason =
      errData?.error?.message ||
      errText ||
      `HTTP ${initRes.status}`;
    throw new Error(`YouTube upload init failed: ${reason}`);
  }

  const uploadUrl = initRes.headers.get("location");
  if (!uploadUrl) {
    throw new Error("YouTube did not return a resumable upload URL.");
  }

  const uploadRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": videoMimeType,
      "Content-Length": String(videoBytes.byteLength),
    },
    body: videoBytes,
  });

  const uploadText = await uploadRes.text();
  const uploadData = safeJsonParse(uploadText);

  if (!uploadRes.ok || !uploadData?.id) {
    const reason =
      uploadData?.error?.message ||
      uploadText ||
      `HTTP ${uploadRes.status}`;
    throw new Error(`YouTube video upload failed: ${reason}`);
  }

  return `https://www.youtube.com/shorts/${uploadData.id}`;
}

async function saveRefreshedToken(
  userChannelId: string,
  accessToken: string,
  refreshToken: string,
  expiresAt?: string | number | null
) {
  await connectDB();
  await UserChannel.updateOne(
    { _id: userChannelId },
    {
      $set: {
        access_token: encrypt(accessToken),
        refresh_token: encrypt(refreshToken),
        token_expires_at: expiresAt ? new Date(expiresAt) : null,
      },
    }
  );
}

async function markPostPublished(postId: string, publishedUrl: string | null) {
  await connectDB();
  await ScheduledPost.updateOne(
    { _id: postId },
    {
      $set: {
        status: "published",
        published_at: new Date(),
        published_url: publishedUrl,
        error_message: null,
      },
    }
  );
}

async function markPostFailed(postId: string, errorMessage: string) {
  await connectDB();
  await ScheduledPost.updateOne(
    { _id: postId },
    {
      $set: {
        status: "failed",
        error_message: errorMessage,
      },
    }
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function safeJsonParse(text: string): any {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
