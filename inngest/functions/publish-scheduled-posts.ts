import { connectDB } from "@/lib/db/mongodb";
import { ScheduledPost, UserChannel } from "@/lib/models";
import { inngest } from "../client";
import { ImageObject, PostType } from "@/types/post.type";
import { decrypt, encrypt } from "@/lib/encryption";
import { refreshOauthToken } from "@/lib/social-oauth";
import { getAppBaseUrl, getResolvedOAuthForType } from "@/lib/social-oauth/config";
import { ChannelTypeEnum } from "@/constants/channels";


type DuePost = {
    id:string
}

const APP_URL = process.env.NEXT_PUBLIC_APP_URL!

export const publishScheduledPostsCron = inngest.createFunction(
    {
        id:"publish-scheduled-posts-cron",
        name:"Publish Scheduled Posts",
        triggers:[
            {
                cron:"*/10 * * * *"
            }
        ]
    },
    async ({step,logger}) => {

        const duePosts = await step.run("load-due-scheduled-posts", async () => {
            await connectDB()
            const now = new Date()
            const data = await ScheduledPost.find({
                status: "queue",
                scheduled_at: { $lte: now },
            })
                .select("_id")
                .sort({ scheduled_at: 1 })
                .lean()

            logger.info("Load due scheduled posts", { count: data.length })
            return data.map((p) => ({ id: p._id.toString() })) as DuePost[]
        })

        if(duePosts.length === 0){
            return { queued: 0}
        }
        logger.info("Send out the post for publish", { count: duePosts.length })

        await step.sendEvent(
            "send-out-post-for-publish",
            duePosts.map(post => ({
                name:"post/publish.requested",
                data: {
                    postId: post.id
                }
            }))
        )

        return { message:"sent out posts for publishing", queued: duePosts.length}
    }
)

export const publishScheduledPost = inngest.createFunction(
    {
        id:"publish-scheduled-post",
        name:"Publish Scheduled Post",
        triggers:{
            event:"post/publish.requested"
        }
    },
    async ({event, step,logger}) => {
       const post = await step.run("load-post", async () => {
        await connectDB()
        const doc = await ScheduledPost.findOne({
            _id: event.data.postId,
            status: "queue",
        })
            .populate({
                path: "user_channel_id",
                select: "+access_token +refresh_token handle profile_image profile_url channel_type_id provider_account_id token_expires_at is_demo",
                populate: {
                    path: "channel_type_id",
                    select: "type name color character_limit",
                },
            })
            .lean()

        if (!doc) {
            return null
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const uc = doc.user_channel_id as any
        if (uc?.is_demo) {
            await markPostPublished(doc._id.toString(), null)
            return { demoPublished: true, id: doc._id.toString() } as unknown as PostType
        }
        const ct = uc?.channel_type_id
        const mapped: PostType = {
            id: doc._id.toString(),
            content: doc.content,
            images: doc.images ?? [],
            scheduled_at: doc.scheduled_at.toISOString(),
            status: doc.status,
            published_url: doc.published_url ?? null,
            user_channel_id: uc?._id?.toString() ?? null,
            user_channels: uc
                ? {
                    id: uc._id.toString(),
                    handle: uc.handle ?? null,
                    profile_image: uc.profile_image ?? null,
                    profile_url: uc.profile_url ?? null,
                    channel_type_id: ct?._id?.toString(),
                    provider_account_id: uc.provider_account_id ?? null,
                    access_token: uc.access_token ?? null,
                    refresh_token: uc.refresh_token ?? null,
                    token_expires_at: uc.token_expires_at
                        ? new Date(uc.token_expires_at).toISOString()
                        : null,
                    channel_types: ct
                        ? {
                            id: ct._id.toString(),
                            type: ct.type,
                            name: ct.name,
                            color: ct.color,
                            character_limit: ct.character_limit,
                            connected: true,
                        }
                        : undefined,
                }
                : undefined,
            created_at: doc.createdAt.toISOString(),
            updated_at: doc.updatedAt.toISOString(),
        }

        logger.info("Load post", { postId: mapped.id })
        return mapped
       })

       if(!post){
        logger.error("Post not found", { postId: event.data.postId })
        return { skipped: true, reason: "post_not_found" }
       }
       // eslint-disable-next-line @typescript-eslint/no-explicit-any
       if ((post as any).demoPublished) {
        return { published: true, demo: true }
       }

       const userChannel = post.user_channels
       if(!userChannel) return {skipped: true, reason: "user_channel_not_found"}

       const channelType = userChannel.channel_types
       if(!channelType) return {skipped: true, reason: "channel_type_not_found"}
       

       const providerType = post.user_channels?.channel_types?.type;
       const accessToken = decrypt(post.user_channels?.access_token)
       const refreshToken = decrypt(post.user_channels?.refresh_token);
       const tokenExpiresAt = post.user_channels?.token_expires_at ? 
            new Date(post.user_channels.token_expires_at).getTime() : null;
        const callbackUrl = `${APP_URL}/api/channel/callback`;
        const shouldRefreshBeforePublish = Boolean(refreshToken) &&
            tokenExpiresAt !== null &&
            tokenExpiresAt <= Date.now()

        if(!providerType || !accessToken){
            logger.error("Missing provider type or access token", { providerType, accessToken })
            return { skipped: true, reason: "missing_provider_or_token" }
        }

        let currentAccessToken = accessToken;

        if(shouldRefreshBeforePublish && refreshToken){
            const result = await step.run("refresh-token", async () => {
                const resolvedAppUrl = await getAppBaseUrl();
                const resolvedOAuth = await getResolvedOAuthForType(providerType as ChannelTypeEnum);
                const data = await refreshOauthToken(
                    providerType as ChannelTypeEnum,
                    refreshToken,
                    `${resolvedAppUrl}/api/channel/callback`,
                    resolvedOAuth.config
                )
                await saveRefreshedToken(post.user_channels?.id, 
                    data.accessToken,
                    data.refreshToken ?? refreshToken,
                    data.expiresAt
                )
                return data;
            })
            currentAccessToken = result.accessToken;
        }
    

         let publishedUrl: string | null = null

         try {
            publishedUrl = await step.run("publish-to-ptrovider", async () => {
                if(providerType === ChannelTypeEnum.TWITTER){
                    return publishToTwitter({
                        accessToken:currentAccessToken,
                        content:post.content,
                        handle: post.user_channels?.handle,
                        images: post.images,
                        logger
                    });
                }
                if(providerType === ChannelTypeEnum.LINKEDIN){
                    return publishToLinkedIn({
                        accessToken: currentAccessToken,
                        text:post.content,
                        authorId: post.user_channels?.provider_account_id,
                        images: post.images,
                        logger
                    });
                }
                if(providerType === ChannelTypeEnum.BLUESKY){
                    return publishToBluesky({
                        accessToken: currentAccessToken,
                        did: post.user_channels?.provider_account_id,
                        handle: post.user_channels?.handle,
                        content: post.content,
                    });
                }
                if(providerType === ChannelTypeEnum.THREADS){
                    return publishToThreads({
                        accessToken: currentAccessToken,
                        userId: post.user_channels?.provider_account_id,
                        content: post.content,
                        images: post.images,
                    });
                }
                if(providerType === ChannelTypeEnum.FACEBOOK){
                    return publishToFacebook({
                        accessToken: currentAccessToken,
                        content: post.content,
                        images: post.images,
                    });
                }
                if(providerType === ChannelTypeEnum.INSTAGRAM){
                    return publishToInstagram({
                        accessToken: currentAccessToken,
                        userId: post.user_channels?.provider_account_id,
                        content: post.content,
                        images: post.images,
                    });
                }
                
                throw new Error(`Publishing for ${providerType} requires additional media/video setup.`)
            })

            await step.run("mark-post-published", async () => {
                await markPostPublished(post.id, publishedUrl);
            })

             return { published: true, provider: providerType }
         } catch (error) {
            logger.error("Failed to publish post", { error })
            const message = error instanceof Error ? error.message : "Unknown error"
            await markPostFailed(post.id, message)
            throw error
         }
    }
)



async function publishToTwitter({
    accessToken,
    content,
    handle,
    images,
    logger
}: {
    accessToken: string;
    content: string;
    handle?: string | null;
    images?: ImageObject[]
    logger: any;
}){
    const mediaIds = images?.length ? 
    await uploadImagesToTwitter({
        accessToken,
        images,
        logger
    }) : [];

    const response = await fetch("https://api.x.com/2/tweets",{
        method:"POST",
        headers:{
            "Authorization": `Bearer ${accessToken}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            text: content,
             ...(mediaIds.length > 0 ? { 
                media: { 
                    media_ids: mediaIds 
                } 
            } : {})
        })
    })

    if(!response.ok) throw new Error("Failed to publish to Twitter")

    const responseText = await response.text()
    let data:any = null;
    try {
        data = JSON.parse(responseText)
    } catch (error) {
        logger.error("Failed to parse Twitter response", { error, responseText })
        data = null
    }

    const postId = data?.data?.id;

    if(!postId) throw new Error("Failed to get post ID from Twitter response")
    
    return handle ? `https://x.com/${handle}/status/${postId}` : null;   
}


async function uploadImagesToTwitter({
    accessToken,
    images,
    logger
}: {
    accessToken: string;
    images: ImageObject[];
    logger: any;
}){
   const mediaIds:string[] = [];

   for(const image of images){
    const fileResponse = await fetch(image.url);
    if(!fileResponse.ok) throw new Error("Failed to fetch image");

    const bytes = await fileResponse.arrayBuffer();
    const contentType = fileResponse.headers.get("content-type")?.split(";")[0].trim();

    const pathname = new URL(image.url).pathname.toLowerCase();

    const mediaType = 
        contentType && 
        contentType != "binary/octet-stream" && 
        contentType != "application/octet-stream" ? contentType :
        pathname.endsWith(".png") ? "image/png" :
        pathname.endsWith(".webp") ? "image/webp" :
        "image/jpeg"

        const formData = new FormData();
        const blob = new Blob([bytes], {type: mediaType});
        formData.append("media", blob);
        formData.append("media_category", "tweet_image");
        formData.append("media_type", mediaType);

        const uploadRes = await fetch("https://api.x.com/2/media/upload", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${accessToken}`
            },
            body: formData
        })

        
        const response = await uploadRes.text();
        logger.info("Twitter media upload response", { response });
        let data:any = null;
        try {
            data = JSON.parse(response);
        } catch (e) {
            logger.error("Failed to parse Twitter media upload response", { response });
            data = null
        }
        
        if(!uploadRes.ok) {
            throw new Error(`Failed to upload media to Twitter: ${response}`)
        }
       
        const mediaId = data?.data?.id || data?.data?.media_key
       if(!mediaId) throw new Error("Failed to get media ID from Twitter response")
       mediaIds.push(mediaId)
   }
   return mediaIds
}



async function publishToLinkedIn({
  accessToken,
  text,
  authorId,
  images,
  logger,

}: {
  accessToken: string
  text: string
  authorId?: string | null
  images?: { url: string; key: string }[]
  logger: any
}) {
  if (!authorId) throw new Error("Missing LinkedIn provider account id.")
  const imageUrn = images?.[0]?.url
    ? await uploadLinkedInImage({
      accessToken,
      authorId,
      imageUrl: images[0].url,
    })
    : null
  const body: Record<string, unknown> = {
    author: `urn:li:person:${authorId}`,
    commentary: text,
    visibility: "PUBLIC",
    distribution: {
      feedDistribution: "MAIN_FEED",
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: "PUBLISHED",
    isReshareDisabledByAuthor: false,
  }

  if (imageUrn) {
    body.content = {
      media: {
        id: imageUrn,
      },
    }
  }
  const response = await fetch("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
      "Linkedin-Version": "202604",
    },
    body: JSON.stringify(body),
  })

  const responseText = await response.text()
  let data: any = null
  try {
    data = responseText ? JSON.parse(responseText) : null
  } catch {
    logger.error("Failed to parse LinkedIn response", { responseText })
  }

  if (!response.ok) {
    throw new Error(data?.message|| "Failed to publish to LinkedIn.")
  }
  const restliId = response.headers.get("x-restli-id") || data?.id || null
  return restliId ? `https://www.linkedin.com/feed/update/${encodeURIComponent(restliId)}` : null
}

async function uploadLinkedInImage({
  accessToken,
  authorId,
  imageUrl,
}: {
  accessToken: string
  authorId: string
  imageUrl: string
}) {
  const initResponse = await fetch("https://api.linkedin.com/rest/images?action=initializeUpload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
      "Linkedin-Version": "202604",
    },
    body: JSON.stringify({
      initializeUploadRequest: {
        owner: `urn:li:person:${authorId}`,
      },
    }),
  })
  const initResponseText = await initResponse.text()
  let initData: { message?: string; value?: { uploadUrl?: string; image?: string } } | null = null
  try {
    initData = initResponseText ? JSON.parse(initResponseText) : null
  } catch {
    throw new Error("Failed to parse LinkedIn image initialization response.")
  }

  if (!initResponse.ok) {
    throw new Error(initData?.message || "Failed to initialize LinkedIn image upload.")
  }
  const uploadUrl = initData?.value?.uploadUrl
  const imageUrn = initData?.value?.image
  if (!uploadUrl || !imageUrn) {
    throw new Error("LinkedIn image upload initialization did not return an upload URL.")
  }
  const imageResponse = await fetch(imageUrl)
  if (!imageResponse.ok) {
    throw new Error("Failed to fetch image for LinkedIn upload.")
  }
  const contentType = imageResponse.headers.get("content-type") || "image/jpeg"
  const imageBuffer = await imageResponse.arrayBuffer()
  const uploadResponse = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
    },
    body: imageBuffer,
  })
  if (!uploadResponse.ok) {
    throw new Error("Failed to upload image to LinkedIn.")
  }

  return imageUrn as string
}


async function saveRefreshedToken(
    userChannelId: string | undefined,
    accessToken: string,
    refreshToken: string,
    expiresAt?: string | number | null
) {
    if(!userChannelId) {
        throw new Error("User channel ID is missing")
    };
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

async function markPostPublished(postId:string, published_url:string | null){
    await connectDB();
    await ScheduledPost.updateOne(
        { _id: postId },
        {
            $set: {
                status: "published",
                published_at: new Date(),
                published_url: published_url,
            },
        }
    );
}

async function markPostFailed(postId:string, errorMessage:string){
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

function formatLinkedInText(text: string): string {
  return text
    // normalize smart quotes to straight quotes
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/(\d+\.)\s{2}/g, '\n\n$1 ')
    // trim
    .trim()
    .slice(0, 3000)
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

  const res = await fetch("https://bsky.social/xrpc/com.atproto.repo.createRecord", {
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
  });
  const data = await res.json();
  if (!res.ok || !data?.uri) {
    throw new Error(data?.message || "Failed to publish to Bluesky");
  }
  const rkey = String(data.uri).split("/").pop();
  return handle && rkey ? `https://bsky.app/profile/${handle}/post/${rkey}` : null;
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
  if (images?.[0]?.url) {
    createBody.set("image_url", images[0].url);
  }

  const createRes = await fetch(
    `https://graph.threads.net/v1.0/${encodeURIComponent(userId)}/threads`,
    { method: "POST", body: createBody }
  );
  const createData = await createRes.json();
  if (!createRes.ok || !createData?.id) {
    throw new Error(createData?.error?.message || "Failed to create Threads post container");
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
    throw new Error(publishData?.error?.message || "Failed to publish Threads post");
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
    `https://graph.facebook.com/v21.0/me/accounts?access_token=${encodeURIComponent(accessToken)}`
  );
  const pagesData = await pagesRes.json();
  const page = Array.isArray(pagesData?.data) ? pagesData.data[0] : null;
  if (!page?.id || !page?.access_token) {
    throw new Error("No Facebook Page found. Connect an account that manages a Facebook Page.");
  }

  const endpoint = images?.[0]?.url
    ? `https://graph.facebook.com/v21.0/${page.id}/photos`
    : `https://graph.facebook.com/v21.0/${page.id}/feed`;

  const body = new URLSearchParams({
    access_token: page.access_token,
  });
  if (images?.[0]?.url) {
    body.set("url", images[0].url);
    body.set("caption", content);
  } else {
    body.set("message", content);
  }

  const postRes = await fetch(endpoint, { method: "POST", body });
  const postData = await postRes.json();
  if (!postRes.ok || !postData?.id) {
    throw new Error(postData?.error?.message || "Failed to publish to Facebook Page");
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
    throw new Error(containerData?.error?.message || "Failed to create Instagram media container");
  }

  const publishRes = await fetch(
    `https://graph.instagram.com/v21.0/${encodeURIComponent(userId)}/media_publish`,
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
    throw new Error(publishData?.error?.message || "Failed to publish Instagram post");
  }
  return `https://www.instagram.com/p/${publishData.id}`;
}