const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelType
} = require('discord.js');

module.exports = {
    category: 'Admin',
    data: new SlashCommandBuilder()
        .setName('forumpost')
        .setDescription('📌 建立論壇討論串，或在文字頻道自動生成自訂名稱的討論串')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageThreads)
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('title')
                .setDescription('討論串名稱（最多 100 字）')
                .setMaxLength(100)
                .setRequired(true)
        )
        .addChannelOption(opt =>
            opt.setName('channel')
                .setDescription('目標論壇頻道或文字頻道（預設為目前所在頻道）')
                .addChannelTypes(
                    ChannelType.GuildForum,
                    ChannelType.GuildText,
                    ChannelType.PublicThread,
                    ChannelType.PrivateThread
                )
        )
        .addAttachmentOption(opt =>
            opt.setName('image')
                .setDescription('討論串首則訊息附帶的圖片')
        )
        .addStringOption(opt =>
            opt.setName('content')
                .setDescription('討論串首則訊息文字內容（可留空，支援 \\n 換行）')
        )
        .addStringOption(opt =>
            opt.setName('tag')
                .setDescription('論壇標籤名稱（僅限論壇頻道，需與標籤名稱完全一致）')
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
            const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
            const rawContent = interaction.options.getString('content') || '';
            const content = rawContent.replace(/\\n/g, '\n').trim();
            const attachment = interaction.options.getAttachment('image');
            const tagName = (interaction.options.getString('tag') || '').trim();

            if (!targetChannel) {
                return await interaction.editReply({ content: '❌ 找不到目標頻道喵！' });
            }

            if (!content && !attachment) {
                return await interaction.editReply({
                    content: '⚠️ 討論串的首則訊息不能完全空白，請至少提供圖片（image）或文字內容（content）喵！'
                });
            }

            const files = attachment ? [attachment] : [];

            // 情況 1：目標是論壇頻道（Forum Channel），直接建立新討論串
            if (targetChannel.type === ChannelType.GuildForum) {
                const appliedTags = [];
                if (tagName && Array.isArray(targetChannel.availableTags)) {
                    const matchedTag = targetChannel.availableTags.find(
                        t => t.name.toLowerCase() === tagName.toLowerCase()
                    );
                    if (matchedTag) {
                        appliedTags.push(matchedTag.id);
                    }
                }

                const createdThread = await targetChannel.threads.create({
                    name: title.slice(0, 100),
                    appliedTags: appliedTags.length > 0 ? appliedTags : undefined,
                    message: {
                        content: content || undefined,
                        files
                    }
                });

                return await interaction.editReply({
                    content: `✅ 已成功在論壇頻道 ${targetChannel} 建立討論串 ${createdThread} 囉喵！`
                });
            }

            // 情況 2：目標本身已經是討論串（Thread），直接發送訊息進去
            if (targetChannel.isThread()) {
                await targetChannel.send({
                    content: content || undefined,
                    files
                });

                return await interaction.editReply({
                    content: `✅ 已將內容發送至討論串 ${targetChannel} 囉喵！`
                });
            }

            // 情況 3：目標是一般文字頻道（沒有討論串），先發首則訊息再自動建立自訂名稱的討論串
            if (targetChannel.type === ChannelType.GuildText) {
                const starterMessage = await targetChannel.send({
                    content: content || undefined,
                    files
                });

                const createdThread = await starterMessage.startThread({
                    name: title.slice(0, 100),
                    autoArchiveDuration: 1440 // 24 小時無新訊息自動封存
                });

                return await interaction.editReply({
                    content: `✅ 已在 ${targetChannel} 發送貼文並自動生成討論串 ${createdThread} 囉喵！`
                });
            }

            return await interaction.editReply({
                content: '❌ 不支援在此頻道類型建立討論串喵！'
            });

        } catch (error) {
            try {
                await interaction.editReply({
                    content: '❌ 建立討論串失敗，請確認機器人擁有「建立公開討論串」、「傳送檔案」權限，或檢查論壇是否強制要求選擇標籤喵！'
                });
            } catch (e) { }
        }
    }
};