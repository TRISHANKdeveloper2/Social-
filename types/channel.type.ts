import { ChannelTypeEnum } from "@/constants/channels"

export type ChannelType = {
    id: string
    type: ChannelTypeEnum
    name?: string
    color: string
    character_limit: number
    connected: boolean
    user_channel_id?: string | null
    account_type?: "personal" | "organization" | null
    account_name?: string | null
    handle?: string | null
    profile_image?: string | null
    profile_url?: string | null
    is_demo?: boolean
    oauth_configured?: boolean
    missing_keys?: string[]
    auth_method?: "oauth" | "app_password"
}
