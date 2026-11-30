const {
    SlashCommandBuilder,
    EmbedBuilder,
    PermissionFlagsBits,
    ChannelType
} = require('discord.js');

module.exports = {
    category: 'Admin',
    data: new SlashCommandBuilder()
        .setName('threadpost')
        .setDescription('📌 開討論串')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .setDMPermission(false)
        .addStringOption(opt =>
            opt.setName('title')
                .setDescription('貼文／討論串標題')
                .setRequired(true)
        )
        .addStringOption(opt =>
            opt.setName('content')
                .setDescription('內文說明（可選，支援換行請用 \\n）')
        )
        .addAttachmentOption(opt =>
            opt.setName('image')
                .setDescription('附帶圖片檔案（可選）')
        )
        .addChannelOption(opt =>
            opt.setName('channel')
                .setDescription('指定發布的論壇頻道或文字頻道（預設為目前頻道）')
                .addChannelTypes(ChannelType.GuildForum, ChannelType.GuildText)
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
            const formattedContent = rawContent.replace(/\\n/g, '\n').trim();
            const attachment = interaction.options.getAttachment('image');
            const targetChannel = interaction.options.getChannel('channel') || interaction.channel;

            if (!targetChannel) {
                return await interaction.editReply({ content: '❌ 找不到指定的頻道喵！' });
            }

            const files = [];
            let imageUrl = null;

            if (attachment) {
                files.push(attachment);
                imageUrl = `attachment://${attachment.name}`;
            }

            const embed = new EmbedBuilder()
                .setAuthor({
                    name: interaction.member?.displayName || interaction.user.username,
                    iconURL: interaction.user.displayAvatarURL({ extension: 'png', size: 256 })
                })
                .setTitle(title)
                .setColor('#2B2D31')
                .setTimestamp();

            if (formattedContent) {
                embed.setDescription(formattedContent);
            }
            if (imageUrl) {
                embed.setImage(imageUrl);
            }

            // 若目標是論壇頻道（ForumChannel），直接建立新討論串
            if (targetChannel.type === ChannelType.GuildForum) {
                const createdThread = await targetChannel.threads.create({
                    name: title.slice(0, 100),
                    message: {
                        content: formattedContent || undefined,
                        embeds: imageUrl ? [
                            new EmbedBuilder()
                                .setColor('#2B2D31')
                                .setImage(imageUrl)
                                .setTimestamp()
                        ] : undefined,
                        files
                    }
                });

                return await interaction.editReply({
                    content: `✅ 已在 ${targetChannel} 建立討論串 ${createdThread} 囉喵！`
                });
            }

            // 若目標是一般文字頻道，以貼文卡片樣式發送
            if (targetChannel.isTextBased()) {
                await targetChannel.send({
                    embeds: [embed],
                    files
                });

                return await interaction.editReply({
                    content: `✅ 已在 ${targetChannel} 發布貼文卡片囉喵！`
                });
            }

            return await interaction.editReply({ content: '❌ 此頻道類型不支援發布貼文喵！' });
        } catch (error) {
            try {
                await interaction.editReply({
                    content: '❌ 發布貼文時發生錯誤，請確認機器人是否有該頻道的發文與建串權限喵！'
                });
            } catch (e) { }
        }
    }
};
