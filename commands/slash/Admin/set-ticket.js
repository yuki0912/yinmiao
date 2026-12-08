const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionFlagsBits,
    ChannelType,
    MessageFlags
} = require('discord.js');
const Ticket = require('../../../models/Ticket');

module.exports = {
    category: "Admin",
    data: new SlashCommandBuilder()
        .setName('set-ticket')
        .setDescription('發送工單建立訊息（管理員專用）')
        .addChannelOption(option =>
            option.setName('channel')
                .setDescription('請選擇要發送工單訊息的目標頻道（選填，預設為已存設定或當前頻道）')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(false)
        )
        .addStringOption(option =>
            option.setName('title')
                .setDescription('自訂工單卡片標題（選填）')
                .setRequired(false)
        )
        .addStringOption(option =>
            option.setName('description')
                .setDescription('自訂工單卡片說明內文（選填，可輸入 \\n 換行）')
                .setRequired(false)
        )
        .addStringOption(option =>
            option.setName('footer')
                .setDescription('自訂工單卡片頁尾（選填）')
                .setRequired(false)
        )
        .addStringOption(option =>
            option.setName('color')
                .setDescription('自訂卡片顏色（選填，例如：#FFC8DD）')
                .setRequired(false)
        )
        .addStringOption(option =>
            option.setName('button_label')
                .setDescription('自訂按鈕文字（選填，預設：建立工單）')
                .setRequired(false)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    isNew: true,

    async execute(interaction) {
        if (!interaction.guild) {
            return await interaction.reply({
                content: '❌ 此指令只能在 Discord 伺服器內使用喵！',
                flags: [MessageFlags.Ephemeral]
            });
        }

        const guildId = interaction.guild.id;
        const guildName = interaction.guild.name || guildId;

        const inputTitle = interaction.options.getString('title');
        const inputDescription = interaction.options.getString('description')?.replace(/\\n/g, '\n');
        const inputFooter = interaction.options.getString('footer');
        const inputColor = interaction.options.getString('color');
        const inputButtonLabel = interaction.options.getString('button_label');

        let panel = await Ticket.findOne({ guildId });

        const embedTitle = inputTitle || panel?.title || '📩 聯絡支援 / 建立工單';
        const embedDescription = inputDescription || panel?.description || '如果你需要管理員協助、舉報玩家或提出建議，請點擊下方按鈕喵！\n\n點擊後，銀喵會為你開一個專屬的私密頻道。';
        const embedFooter = inputFooter || panel?.footer || '銀喵 YinMiao 工單系統';
        let embedColor = inputColor || panel?.color || '#FFC8DD';
        const buttonLabel = inputButtonLabel || panel?.buttonLabel || '建立工單';

        const embed = new EmbedBuilder()
            .setTitle(embedTitle)
            .setDescription(embedDescription)
            .setThumbnail(interaction.client.user.displayAvatarURL())
            .setFooter({
                text: embedFooter,
                iconURL: interaction.client.user.displayAvatarURL()
            });

        try {
            embed.setColor(embedColor);
        } catch {
            embedColor = '#FFC8DD';
            embed.setColor(embedColor);
        }

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('create_ticket')
                .setLabel(buttonLabel)
                .setEmoji('🎫')
                .setStyle(ButtonStyle.Primary)
        );

        const chosenChannel = interaction.options.getChannel('channel');
        let targetChannel = chosenChannel || interaction.channel;

        if (!chosenChannel && panel?.channelId) {
            const fetchChannel = await interaction.guild.channels.fetch(panel.channelId).catch(() => null);
            if (fetchChannel && fetchChannel.isTextBased()) {
                targetChannel = fetchChannel;
            }
        }

        try {
            const sentMessage = await targetChannel.send({ embeds: [embed], components: [row] });

            if (!panel) {
                panel = new Ticket({ guildId, guildName });
            }

            panel.guildName = guildName;
            panel.title = embedTitle;
            panel.description = embedDescription;
            panel.footer = embedFooter;
            panel.color = embedColor;
            panel.buttonLabel = buttonLabel;
            panel.channelId = targetChannel.id;
            panel.messageId = sentMessage.id;

            await panel.save();

            await interaction.reply({
                content: `✨ **喵！工單面板發送成功！**\n📢 投放目標頻道：<#${targetChannel.id}>\n🏷️ 卡片標題：\`${embedTitle}\`\n🎨 主題色彩：\`${embedColor}\``,
                flags: [MessageFlags.Ephemeral]
            });
        } catch (error) {
            await interaction.reply({
                content: `❌ 哇西了！銀喵沒辦法把工單卡片發送到 <#${targetChannel.id}> 喵！請檢查銀喵在該頻道是否有「觀看頻道」和「發送訊息」的權限唷！`,
                flags: [MessageFlags.Ephemeral]
            }).catch(() => null);
        }
    }
};