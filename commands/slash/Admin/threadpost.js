const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelType
} = require('discord.js');

module.exports = {
    category: 'Admin',
    data: new SlashCommandBuilder()
        .setName('forumpost')
        .setDescription('📌 在論壇頻道建立新的討論串貼文')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageThreads)
        .setDMPermission(false)
        .addChannelOption(opt =>
            opt.setName('forum')
                .setDescription('要建立討論串的論壇頻道')
                .addChannelTypes(ChannelType.GuildForum)
                .setRequired(true)
        )
        .addStringOption(opt =>
            opt.setName('title')
                .setDescription('討論串標題（選填，留空將自動生成名稱）')
                .setMaxLength(100)
                .setRequired(false)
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

            const forumChannel = interaction.options.getChannel('forum', true);
            const rawTitle = (interaction.options.getString('title') || '').trim();
            const rawContent = interaction.options.getString('content') || '';
            const content = rawContent.replace(/\\n/g, '\n').trim();
            const attachment = interaction.options.getAttachment('image');
            const tagName = (interaction.options.getString('tag') || '').trim();

            if (forumChannel.type !== ChannelType.GuildForum) {
                return await interaction.editReply({ content: '❌ 請選擇論壇頻道（Forum Channel）喵！' });
            }

            // 論壇頻道首則訊息至少需要文字或附件其中一項
            if (!content && !attachment) {
                return await interaction.editReply({
                    content: '⚠️ 論壇討論串的首則訊息不能完全空白，請至少提供圖片（image）或文字內容（content）喵！'
                });
            }

            // 若未提供標題，自動依序從「內文首行 → 圖片去副檔名 → 論壇名稱＋時間戳」生成標題
            let finalTitle = rawTitle;
            if (!finalTitle) {
                if (content) {
                    const firstLine = content.split('\n').map(l => l.trim()).find(Boolean) || '';
                    finalTitle = firstLine.replace(/[*_~`#>]/g, '').trim();
                } else if (attachment && attachment.name) {
                    finalTitle = attachment.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim();
                }

                if (!finalTitle) {
                    const now = new Date();
                    const stamp = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                    finalTitle = `${forumChannel.name} · ${stamp}`;
                }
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
                name: finalTitle.slice(0, 100),
                appliedTags: appliedTags.length > 0 ? appliedTags : undefined,
                message: {
                    content: content || undefined,
                    files
                }
            });

            await interaction.editReply({
                content: `✅ 已成功在 ${forumChannel} 建立討論串 ${createdThread} 囉喵！`
            });

        } catch (error) {
            try {
                await interaction.editReply({
                    content: '❌ 建立論壇討論串失敗，請確認機器人擁有「建立公開討論串」與「傳送檔案」權限，或檢查論壇是否強制要求選擇標籤喵！'
                });
            } catch (e) { }
        }
    }
};