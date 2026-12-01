const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelType
} = require('discord.js');

module.exports = {
    category: 'Admin',
    data: new SlashCommandBuilder()
        .setName('threadpost')
        .setDescription('📌 在論壇頻道建立新的討論串貼文（無頻道時自動建立）')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageThreads)
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('title')
                .setDescription('討論串標題（最多 100 字）')
                .setMaxLength(100)
                .setRequired(true)
        )
        .addChannelOption(opt =>
            opt.setName('forum')
                .setDescription('指定論壇頻道（未填寫則自動尋找或建立論壇頻道）')
                .addChannelTypes(ChannelType.GuildForum)
        )
        .addAttachmentOption(opt =>
            opt.setName('image')
                .setDescription('討論串首則訊息附帶的圖片（建議上傳圖片以還原截圖樣式）')
        )
        .addStringOption(opt =>
            opt.setName('content')
                .setDescription('討論串首則訊息文字內容（可留空，支援 \\n 換行）')
        )
        .addStringOption(opt =>
            opt.setName('tag')
                .setDescription('論壇標籤名稱（可選，需與頻道內設定的標籤名稱完全一致）')
        ),

    async execute(interaction) {
        if (!interaction.deferred && !interaction.replied) {
            await interaction.deferReply({ ephemeral: true });
        }

        try {
            if (!interaction.guild) {
                return await interaction.editReply({ content: '請在 Discord 伺服器內使用此指令喵。' });
            }

            const title = interaction.options.getString('title', true).trim();
            const rawContent = interaction.options.getString('content') || '';
            const content = rawContent.replace(/\\n/g, '\n').trim();
            const attachment = interaction.options.getAttachment('image');
            const tagName = (interaction.options.getString('tag') || '').trim();

            if (!content && !attachment) {
                return await interaction.editReply({
                    content: '⚠️ 論壇討論串的首則訊息不能完全空白，請至少提供圖片（image）或文字內容（content）喵！'
                });
            }

            // 1. 取得指定的論壇頻道
            let forumChannel = interaction.options.getChannel('forum');
            let autoCreatedNotice = '';

            // 2. 若未指定，先檢查目前頻道是否本身為論壇或其所屬父頻道為論壇
            if (!forumChannel) {
                if (interaction.channel?.type === ChannelType.GuildForum) {
                    forumChannel = interaction.channel;
                } else if (interaction.channel?.parent?.type === ChannelType.GuildForum) {
                    forumChannel = interaction.channel.parent;
                }
            }

            // 3. 若仍未找到，搜尋伺服器內第一個可用的論壇頻道
            if (!forumChannel) {
                const channels = await interaction.guild.channels.fetch();
                forumChannel = channels.find(ch => ch && ch.type === ChannelType.GuildForum) || null;
            }

            // 4. 若整個伺服器完全沒有論壇頻道，自動建立一個新的論壇頻道
            if (!forumChannel) {
                forumChannel = await interaction.guild.channels.create({
                    name: '📢-論壇討論區',
                    type: ChannelType.GuildForum,
                    topic: '由機器人自動建立的論壇討論區'
                });
                autoCreatedNotice = '\n（偵測到伺服器尚無論壇頻道，已自動為你建立新的論壇頻道喵！）';
            }

            // 比對論壇標籤（若有填寫）
            const appliedTags = [];
            if (tagName && Array.isArray(forumChannel.availableTags)) {
                const matchedTag = forumChannel.availableTags.find(
                    t => t.name.toLowerCase() === tagName.toLowerCase()
                );
                if (matchedTag) {
                    appliedTags.push(matchedTag.id);
                }
            }

            const files = attachment ? [attachment] : [];

            const createdThread = await forumChannel.threads.create({
                name: title.slice(0, 100),
                appliedTags: appliedTags.length > 0 ? appliedTags : undefined,
                message: {
                    content: content || undefined,
                    files
                }
            });

            await interaction.editReply({
                content: `✅ 已成功在 ${forumChannel} 建立討論串 ${createdThread} 囉喵！${autoCreatedNotice}`
            });

        } catch (error) {
            try {
                await interaction.editReply({
                    content: '❌ 建立論壇討論串失敗，請確認機器人擁有「管理頻道」、「建立公開討論串」與「傳送檔案」權限，或檢查論壇是否強制要求選擇標籤喵！'
                });
            } catch (e) { }
        }
    }
};