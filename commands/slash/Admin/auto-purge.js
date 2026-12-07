const {
    SlashCommandBuilder,
    EmbedBuilder,
    PermissionFlagsBits,
    ChannelType
} = require('discord.js');
const AutoPurge = require('../../../models/AutoPurge');

module.exports = {
    category: 'Admin',
    data: new SlashCommandBuilder()
        .setName('autopurge')
        .setDescription('🧹 設定頻道自動刪除超過一星期（7天）的舊訊息')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .setDMPermission(false)
        .addSubcommand(sub =>
            sub.setName('enable')
                .setDescription('開啟指定頻道的自動清理功能')
                .addChannelOption(opt =>
                    opt.setName('channel')
                        .setDescription('要自動清理訊息的頻道（預設為目前頻道）')
                        .addChannelTypes(ChannelType.GuildText)
                )
                .addBooleanOption(opt =>
                    opt.setName('ignore_pinned')
                        .setDescription('是否保留已釘選的訊息（預設為 是）')
                )
        )
        .addSubcommand(sub =>
            sub.setName('disable')
                .setDescription('關閉指定頻道的自動清理功能')
                .addChannelOption(opt =>
                    opt.setName('channel')
                        .setDescription('要關閉自動清理的頻道（預設為目前頻道）')
                        .addChannelTypes(ChannelType.GuildText)
                )
        )
        .addSubcommand(sub =>
            sub.setName('list')
                .setDescription('查看伺服器目前所有自動清理中的頻道')
        ),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        try {
            if (!interaction.guild) {
                return await interaction.editReply({ content: '請在 Discord 伺服器內使用此指令喵。' });
            }

            const sub = interaction.options.getSubcommand();

            if (sub === 'enable') {
                const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
                const ignorePinned = interaction.options.getBoolean('ignore_pinned') ?? true;

                await AutoPurge.findOneAndUpdate(
                    { channelId: targetChannel.id },
                    {
                        $set: {
                            guildId: interaction.guild.id,
                            guildName: interaction.guild.name,
                            channelId: targetChannel.id,
                            days: 7,
                            ignorePinned
                        }
                    },
                    { upsert: true, new: true }
                );

                return await interaction.editReply({
                    content: `✅ 已開啟 ${targetChannel} 的自動清理功能！\n超過 **7 天（一星期）** 的訊息將會自動刪除（${ignorePinned ? '保留釘選訊息' : '包含釘選訊息'}）喵。`
                });
            }

            if (sub === 'disable') {
                const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
                const deleted = await AutoPurge.findOneAndDelete({
                    guildId: interaction.guild.id,
                    channelId: targetChannel.id
                });

                if (!deleted) {
                    return await interaction.editReply({
                        content: `⚠️ ${targetChannel} 目前並未開啟自動清理功能喵。`
                    });
                }

                return await interaction.editReply({
                    content: `🛑 已關閉 ${targetChannel} 的自動清理功能喵！`
                });
            }

            if (sub === 'list') {
                const list = await AutoPurge.find({ guildId: interaction.guild.id });
                if (!list.length) {
                    return await interaction.editReply({
                        content: '📭 目前伺服器沒有任何頻道開啟自動清理功能喵。'
                    });
                }

                const embed = new EmbedBuilder()
                    .setColor('#38BDF8')
                    .setTitle('🧹 自動清理頻道列表（保留 7 天內訊息）')
                    .setDescription(
                        list.map((item, idx) =>
                            `${idx + 1}. <#${item.channelId}> · ${item.ignorePinned ? '📌 保留釘選' : '🗑️ 全部清理'}`
                        ).join('\n')
                    );

                return await interaction.editReply({ embeds: [embed] });
            }
        } catch (error) {
            try {
                await interaction.editReply({
                    content: '❌ 設定自動清理時發生錯誤，請稍後再試喵！'
                });
            } catch (e) { }
        }
    }
};