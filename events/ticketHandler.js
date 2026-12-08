const {
    Events,
    ChannelType,
    PermissionFlagsBits,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags
} = require('discord.js');
const Ticket = require('../models/Ticket');

function sanitizeChannelName(username) {
    const cleaned = String(username || 'user')
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
    return `ticket-${cleaned || 'user'}`.slice(0, 100);
}

module.exports = {
    name: Events.InteractionCreate,
    async execute(interaction) {
        if (!interaction.isButton()) return;

        const { guild, user, customId, channel } = interaction;
        if (!guild) return;

        // --- 建立工單 ---
        if (customId === 'create_ticket') {
            await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

            try {
                const existingTicket = await Ticket.findOne({
                    guildId: guild.id,
                    userId: user.id,
                    status: 'open'
                });

                if (existingTicket) {
                    const existingChannel = guild.channels.cache.get(existingTicket.channelId)
                        || await guild.channels.fetch(existingTicket.channelId).catch(() => null);

                    if (existingChannel) {
                        return interaction.editReply({
                            content: `你已經有一個開啟中的工單了喵：${existingChannel}`
                        });
                    }

                    await Ticket.updateOne({ _id: existingTicket._id }, { $set: { status: 'closed' } });
                }

                const adminRoles = guild.roles.cache.filter(role =>
                    role.permissions.has(PermissionFlagsBits.Administrator)
                );

                const overwrites = [
                    {
                        id: guild.id,
                        deny: [PermissionFlagsBits.ViewChannel],
                    },
                    {
                        id: user.id,
                        allow: [
                            PermissionFlagsBits.ViewChannel,
                            PermissionFlagsBits.SendMessages,
                            PermissionFlagsBits.ReadMessageHistory
                        ],
                    },
                    {
                        id: interaction.client.user.id,
                        allow: [
                            PermissionFlagsBits.ViewChannel,
                            PermissionFlagsBits.SendMessages,
                            PermissionFlagsBits.ReadMessageHistory,
                            PermissionFlagsBits.ManageChannels
                        ],
                    }
                ];

                adminRoles.forEach(role => {
                    overwrites.push({
                        id: role.id,
                        allow: [
                            PermissionFlagsBits.ViewChannel,
                            PermissionFlagsBits.SendMessages,
                            PermissionFlagsBits.ReadMessageHistory
                        ],
                    });
                });

                const ticketChannel = await guild.channels.create({
                    name: sanitizeChannelName(user.username),
                    type: ChannelType.GuildText,
                    permissionOverwrites: overwrites,
                });

                await Ticket.create({
                    guildId: guild.id,
                    channelId: ticketChannel.id,
                    userId: user.id,
                    status: 'open'
                });

                const welcomeEmbed = new EmbedBuilder()
                    .setTitle('🎫 工單已建立')
                    .setDescription(`你好 ${user}，請在此說明你的問題。\n管理員會盡快趕來處理喵！`)
                    .setColor('#FFC8DD')
                    .setTimestamp();

                const closeRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('close_ticket')
                        .setLabel('關閉工單')
                        .setEmoji('🔒')
                        .setStyle(ButtonStyle.Danger)
                );

                const adminMention = adminRoles.first() ? `<@&${adminRoles.first().id}>` : '';

                await ticketChannel.send({
                    content: `${user} 歡迎喵！`,
                    embeds: [welcomeEmbed],
                    components: [closeRow]
                });

                await interaction.editReply({
                    content: `工單已建立！請前往 ${ticketChannel} 喵！`
                });
            } catch (err) {
                await interaction.editReply({
                    content: '建立頻道時出錯了喵...'
                }).catch(() => null);
            }
        }

        // --- 關閉工單 ---
        if (customId === 'close_ticket') {
            await interaction.reply('🔒 此頻道將在 5 秒後關閉並刪除喵...');

            if (channel) {
                await Ticket.updateOne(
                    { guildId: guild.id, channelId: channel.id },
                    { $set: { status: 'closed' } }
                ).catch(() => null);

                setTimeout(() => {
                    channel.delete().catch(() => { });
                }, 5000);
            }
        }
    }
};