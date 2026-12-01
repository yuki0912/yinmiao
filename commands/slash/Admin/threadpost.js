const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelType
} = require('discord.js');

module.exports = {
    category: 'Admin',
    data: new SlashCommandBuilder()
        .setName('forumpost')
        .setDescription('📌 在論壇頻道或討論串建立新的貼文（支援無討論串時依自訂名稱自動建立）')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageThreads)
        .setDMPermission(false)
        .addChannelOption(opt =>
            opt.setName('channel')
                .setDescription('目標論壇頻道或文字頻道')
                .addChannelTypes(ChannelType.GuildForum, ChannelType.GuildText)
                .setRequired(true)
        )
        .addStringOption(opt =>
            opt.setName('title')
                .setDescription('貼文／討論串標題（最多 100 字）')
                .setMaxLength(100)
                .setRequired(true)
        )
        .addStringOption(opt =>
            opt.setName('thread_name')
                .setDescription('自訂討論串名稱（若無對應討論串時將以此名稱自動建立）')
                .setMaxLength(100)
        )
        .addAttachmentOption(opt =>
            opt.setName('image')
                .setDescription('附帶的圖片檔案（可選）')
        )
        .addStringOption(opt =>
            opt.setName('content')
                .setDescription('貼文文字內容（可留空，支援 \\n 換行）')
        )
        .addStringOption(opt =>
            opt.setName('tag')
                .setDescription('論壇標籤名稱（僅論壇頻道適用，需與頻道標籤名稱一致）')
        ),

    async execute(interaction) {
        if (!interaction.deferred && !interaction.replied) {
            await interaction.deferReply({ ephemeral: true });
        }

        try {
            if (!interaction.guild) {
                return await interaction.editReply({ content: '請在 Discord 伺服器內使用此指令喵。' });
            }

            const targetChannel = interaction.options.getChannel('channel', true);
            const title = interaction.options.getString('title', true).trim();
            const customThreadName = (interaction.options.getString('thread_name') || '').trim();
            const rawContent = interaction.options.getString('content') || '';
            const content = rawContent.replace(/\\n/g, '\n').trim();
            const attachment = interaction.options.getAttachment('image');
            const tagName = (interaction.options.getString('tag') || '').trim();

            const finalBody = content || (targetChannel.type === ChannelType.GuildForum ? '' : `**${title}**`);

            if (!finalBody && !attachment) {
                return await interaction.editReply({
                    content: '⚠️ 貼文內容不能完全空白，請至少提供圖片（image）或文字內容（content）喵！'
                });
            }

            const files = attachment ? [attachment] : [];

            // 1. 論壇頻道：直接建立新討論串（優先使用自訂 thread_name，否則用 title）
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

                const threadTitle = (customThreadName || title).slice(0, 100);
                const messagePayload = customThreadName && title !== customThreadName
                    ? `**${title}**${content ? `\n${content}` : ''}`
                    : (content || undefined);

                const createdThread = await targetChannel.threads.create({
                    name: threadTitle,
                    appliedTags: appliedTags.length > 0 ? appliedTags : undefined,
                    message: {
                        content: messagePayload,
                        files
                    }
                });

                return await interaction.editReply({
                    content: `✅ 已在 ${targetChannel} 建立討論串 ${createdThread} 囉喵！`
                });
            }

            // 2. 一般文字頻道：若指定了 thread_name，尋找既有討論串；沒有則自動建立
            if (targetChannel.type === ChannelType.GuildText) {
                if (customThreadName) {
                    const activeThreads = await targetChannel.threads.fetchActive().catch(() => null);
                    let targetThread = activeThreads?.threads.find(
                        t => t.name.toLowerCase() === customThreadName.toLowerCase()
                    );

                    if (!targetThread) {
                        const archivedThreads = await targetChannel.threads.fetchArchived().catch(() => null);
                        targetThread = archivedThreads?.threads.find(
                            t => t.name.toLowerCase() === customThreadName.toLowerCase()
                        );
                    }

                    let createdNew = false;
                    if (!targetThread) {
                        targetThread = await targetChannel.threads.create({
                            name: customThreadName.slice(0, 100),
                            autoArchiveDuration: 1440
                        });
                        createdNew = true;
                    }

                    const payloadText = content ? `**${title}**\n${content}` : `**${title}**`;
                    await targetThread.send({
                        content: payloadText,
                        files
                    });

                    return await interaction.editReply({
                        content: createdNew
                            ? `✅ 頻道內原本沒有「${customThreadName}」討論串，已自動建立 ${targetThread} 並發布貼文囉喵！`
                            : `✅ 已在既有討論串 ${targetThread} 中發布貼文囉喵！`
                    });
                }

                // 未填寫 thread_name 時，直接在文字頻道發送
                const payloadText = content ? `**${title}**\n${content}` : `**${title}**`;
                await targetChannel.send({
                    content: payloadText,
                    files
                });

                return await interaction.editReply({
                    content: `✅ 已在 ${targetChannel} 發布貼文囉喵！`
                });
            }

            return await interaction.editReply({ content: '❌ 不支援的頻道類型喵！' });
        } catch (error) {
            try {
                await interaction.editReply({
                    content: '❌ 處理貼文或討論串時發生錯誤，請確認機器人權限與參數是否正確喵！'
                });
            } catch (e) { }
        }
    }
};