const {
    Events,
    MessageFlags,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    PermissionFlagsBits,
    ChannelType
} = require('discord.js');
const GuildConfig = require('../models/GuildConfig');
const Ticket = require('../models/Ticket');

function sanitizeChannelName(username) {
    const cleaned = String(username || 'user')
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
    return `ticket-${cleaned || 'user'}`.slice(0, 100);
}

function createEmbedControls(channelId, count) {
    return [new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('embed:add:' + channelId)
            .setLabel(count >= 10 ? '已達 10 張上限' : '➕ 追加卡片（還可加 ' + (10 - count) + ' 張）')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(count >= 10),
        new ButtonBuilder()
            .setCustomId('embed:send:' + channelId)
            .setLabel('🚀 發送到頻道')
            .setStyle(ButtonStyle.Success)
    )];
}

function validateUrl(value, label) {
    if (!value) return undefined;
    let parsed;
    try { parsed = new URL(value.trim()); }
    catch { throw new Error(label + '網址格式不正確。'); }
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error(label + '必須使用 http:// 或 https://。');
    return parsed.href;
}

function applyUserFooter(embed, interaction) {
    const displayName = interaction.member?.displayName || interaction.user.globalName || interaction.user.username;
    embed.setFooter({
        text: displayName,
        iconURL: interaction.user.displayAvatarURL({ size: 256 })
    });
}

function getEmbedTextLength(embed) {
    const data = embed.toJSON();
    const parts = [data.title, data.description, data.author?.name, data.footer?.text];
    return parts.reduce((total, value) => total + (typeof value === 'string' ? value.length : 0), 0);
}

function getEmbedFromModal(fields, index, interaction) {
    const read = id => fields.getTextInputValue(id).trim();
    const embed = new EmbedBuilder();
    const title = read('card_title');
    const description = read('card_description');
    const color = read('card_color');
    const image = validateUrl(read('card_image'), 'Image');
    const advanced = read('card_advanced');

    if (title) embed.setTitle(title);
    if (description) embed.setDescription(description);
    if (color) {
        if (!/^#[0-9A-F]{6}$/i.test(color)) throw new Error('Color 請使用六位色碼，例如 #0099ff。');
        embed.setColor(color);
    }

    const settings = {};
    for (const line of advanced.split(/\r?\n/)) {
        if (!line.trim()) continue;
        const splitAt = line.indexOf(':');
        if (splitAt < 1) throw new Error('進階設定每行請使用「項目: 內容」格式。');
        const key = line.slice(0, splitAt).trim().toLowerCase();
        const value = line.slice(splitAt + 1).trim();

        if (key === 'url') settings.url = value;
        else if (key === 'author') settings.author = value;
        else if (key === 'author icon') settings.authorIcon = value;
        else if (key === 'author url') settings.authorUrl = value;
        else if (key === 'thumbnail') settings.thumbnail = value;
        else if (key === 'timestamp') settings.timestamp = value.toLowerCase();
        else if (key === 'footer' || key === 'footer icon') {
            throw new Error('Footer 已自動顯示執行指令的使用者名稱和頭像，請移除 Footer 設定。');
        }
        else throw new Error('不認識的進階設定項目：「' + key + '」。');
    }

    const url = validateUrl(settings.url, 'URL');
    if (url) embed.setURL(url);
    if (settings.author) {
        const author = { name: settings.author };
        const iconURL = validateUrl(settings.authorIcon, 'Author Icon');
        const authorURL = validateUrl(settings.authorUrl, 'Author URL');
        if (iconURL) author.iconURL = iconURL;
        if (authorURL) author.url = authorURL;
        embed.setAuthor(author);
    } else if (settings.authorIcon || settings.authorUrl) {
        throw new Error('填寫 Author Icon 或 Author URL 時，也必須填寫 Author。');
    }

    const thumbnail = validateUrl(settings.thumbnail, 'Thumbnail');
    if (thumbnail) embed.setThumbnail(thumbnail);
    if (image) embed.setImage(image);
    if (settings.timestamp === 'true' || settings.timestamp === 'yes') embed.setTimestamp();
    else if (settings.timestamp && settings.timestamp !== 'false' && settings.timestamp !== 'no') {
        const date = new Date(settings.timestamp);
        if (Number.isNaN(date.getTime())) throw new Error('Timestamp 請填 true、false 或有效日期。');
        embed.setTimestamp(date);
    }

    applyUserFooter(embed, interaction);

    const data = embed.toJSON();
    if (![data.title, data.description, data.author, data.thumbnail, data.image].some(Boolean)) {
        throw new Error('第 ' + (index + 1) + ' 張卡片沒有可顯示的內容。');
    }
    return embed;
}

async function fetchSendableChannel(guild, channelId) {
    if (!guild) throw new Error('無法取得伺服器資料，請重新使用 /embed。');
    const channel = await guild.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased() || channel.guildId !== guild.id) throw new Error('找不到原本設定的目標文字頻道。');

    const botMember = guild.members.me || await guild.members.fetchMe().catch(() => null);
    const permissions = botMember && channel.permissionsFor(botMember);
    const sendPermission = typeof channel.isThread === 'function' && channel.isThread()
        ? PermissionFlagsBits.SendMessagesInThreads
        : PermissionFlagsBits.SendMessages;

    if (!permissions || !permissions.has([PermissionFlagsBits.ViewChannel, sendPermission, PermissionFlagsBits.EmbedLinks])) {
        throw new Error('銀喵缺少查看頻道、發送訊息或嵌入連結權限。');
    }
    return channel;
}

function addCardModal(channelId, currentCount) {
    const modal = new ModalBuilder()
        .setCustomId('embed:modal:' + channelId)
        .setTitle('追加 Embed 卡片（目前 ' + currentCount + '/10 張）');

    const inputs = [
        ['card_title', 'Title（標題）', TextInputStyle.Short, false],
        ['card_description', 'Description（內文）', TextInputStyle.Paragraph, false],
        ['card_color', 'Color（例如 #0099ff）', TextInputStyle.Short, false],
        ['card_image', 'Image URL（大圖網址）', TextInputStyle.Short, false],
        ['card_advanced', '其他設定（Footer 自動使用你的名稱和頭像）', TextInputStyle.Paragraph, false]
    ];

    for (const [id, label, style, required] of inputs) {
        const input = new TextInputBuilder()
            .setCustomId(id)
            .setLabel(label)
            .setStyle(style)
            .setRequired(required)
            .setMaxLength(style === TextInputStyle.Paragraph ? 4000 : 2000);
        if (id === 'card_advanced') {
            input.setPlaceholder('Author: 銀喵\\nThumbnail: https://...\\nTimestamp: true\\nFooter 自動顯示你的名稱和頭像');
        }
        modal.addComponents(new ActionRowBuilder().addComponents(input));
    }
    return modal;
}

module.exports = {
    name: Events.InteractionCreate,

    async execute(interaction, client) {
        if (interaction.isChatInputCommand()) {
            const command = client.slashCommands.get(interaction.commandName);

            // 指令已在 Discord 註冊，但本機沒有載入時，也必須回覆互動，不能直接 return。
            if (!command) {
                console.error('[interactionCreate] 找不到 Slash Command：', interaction.commandName);
                await interaction.reply({
                    content: '❌ 找不到這個指令的執行檔，請通知管理員檢查 Bot 指令載入狀態。',
                    flags: [MessageFlags.Ephemeral]
                }).catch(error => console.error('[interactionCreate] 回覆未知指令失敗:', error));
                return;
            }

            try {
                await command.execute(interaction, client);

                // 防止指令執行完畢卻沒有 reply/defer，讓 Discord 永遠停留在「正在回應」。
                if (!interaction.replied && !interaction.deferred && !interaction.__yinmiaoAckHandled) {
                    console.warn('[interactionCreate] 指令未回覆互動：', interaction.commandName);
                    await interaction.reply({
                        content: '⚠️ 指令已執行，但沒有提供互動回覆。請通知管理員檢查此指令。',
                        flags: [MessageFlags.Ephemeral]
                    }).catch(error => console.error('[interactionCreate] 補發互動回覆失敗:', error));
                }
            } catch (error) {
                console.error('執行指令 ' + interaction.commandName + ' 出錯:', error);
                if (error.code === 10062 || error.code === 40060 || interaction.__yinmiaoAckHandled) {
                    console.warn(
                        '[interactionCreate] 互動已逾時或已由其他處理程序確認，停止二次回覆：',
                        interaction.commandName,
                        'code=' + (error.code || 'ack-handled')
                    );
                    return;
                }

                const response = {
                    content: '❌ 執行指令時出錯，請稍後再試。',
                    flags: [MessageFlags.Ephemeral]
                };

                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp(response).catch(replyError => {
                        console.error('[interactionCreate] Follow-up 回覆失敗:', replyError);
                    });
                } else {
                    await interaction.reply(response).catch(replyError => {
                        console.error('[interactionCreate] 初始錯誤回覆失敗:', replyError);
                    });
                }
            }
            return;
        }

        if (interaction.isButton()) {
            const { guild, user, customId, channel } = interaction;

            if (customId === 'create_ticket') {
                if (!guild) return;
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
                        content: `${user} ${adminMention} 歡迎喵！`,
                        embeds: [welcomeEmbed],
                        components: [closeRow]
                    });

                    await interaction.editReply({
                        content: `工單已建立！請前往 ${ticketChannel} 喵！`
                    });
                } catch (error) {
                    console.error('建立工單時出錯:', error);
                    await interaction.editReply({
                        content: '建立頻道時出錯了喵...'
                    }).catch(() => null);
                }
                return;
            }

            if (customId === 'close_ticket') {
                await interaction.reply('🔒 此頻道將在 5 秒後關閉並刪除喵...');

                if (guild && channel) {
                    await Ticket.updateOne(
                        { guildId: guild.id, channelId: channel.id },
                        { $set: { status: 'closed' } }
                    ).catch(() => null);

                    setTimeout(() => {
                        channel.delete().catch(() => { });
                    }, 5000);
                }
                return;
            }

            if (interaction.customId === 'verify_rules') {
                try {
                    const config = await GuildConfig.findOne({ guildId: interaction.guildId });
                    if (!config || !config.rulesRoleId) return interaction.reply({ content: '❌ 伺服器尚未設定認證身份組，請聯絡管理員喵！', flags: [MessageFlags.Ephemeral] });
                    const role = interaction.guild.roles.cache.get(config.rulesRoleId);
                    if (!role) return interaction.reply({ content: '❌ 找不到設定的身份組，可能已被刪除喵！', flags: [MessageFlags.Ephemeral] });
                    if (interaction.member.roles.cache.has(role.id)) return interaction.reply({ content: '喵？你已經擁有 ' + role.name + ' 身份組了喔！', flags: [MessageFlags.Ephemeral] });
                    await interaction.member.roles.add(role);
                    await interaction.reply({ content: '✅ 認證成功！你已獲得 **' + role.name + '** 身份組。', flags: [MessageFlags.Ephemeral] });
                } catch (error) {
                    console.error('處理規則按鈕出錯:', error);
                    await interaction.reply({ content: '❌ 給予身份組時發生錯誤，請檢查機器人權限階級喵！', flags: [MessageFlags.Ephemeral] }).catch(() => null);
                }
                return;
            }

            if (interaction.customId.startsWith('embed:add:')) {
                const channelId = interaction.customId.slice('embed:add:'.length);
                const count = interaction.message?.embeds?.length || 0;
                if (!count || count >= 10) return interaction.reply({ content: '❌ 找不到有效預覽，或已達 10 張上限。', flags: [MessageFlags.Ephemeral] });
                return interaction.showModal(addCardModal(channelId, count));
            }

            if (interaction.customId.startsWith('embed:send:')) {
                const channelId = interaction.customId.slice('embed:send:'.length);
                const previewEmbeds = interaction.message?.embeds || [];
                if (!previewEmbeds.length) return interaction.reply({ content: '❌ 找不到 Embed 預覽，請重新使用 /embed。', flags: [MessageFlags.Ephemeral] });

                await interaction.deferUpdate();
                try {
                    const channel = await fetchSendableChannel(interaction.guild, channelId);
                    const embeds = previewEmbeds.map(item => EmbedBuilder.from(item));
                    const total = embeds.reduce((sum, embed) => sum + getEmbedTextLength(embed), 0);
                    if (embeds.length > 10 || total > 6000) throw new Error('卡片數量或文字總長度超過 Discord 限制。');
                    await channel.send({ embeds });
                    await interaction.editReply({ content: '✅ 已成功將 ' + embeds.length + ' 張 Embed 卡片發送至 ' + channel + '！', embeds: [], components: [] });
                } catch (error) {
                    console.error('發送 Embed 卡片失敗:', error);
                    await interaction.editReply({
                        content: '❌ 發送失敗：' + (error.message || '請檢查銀喵的頻道權限。') + '\n預覽內容已保留，你可以修正權限後再試。',
                        embeds: previewEmbeds,
                        components: createEmbedControls(channelId, previewEmbeds.length)
                    }).catch(() => null);
                }
                return;
            }
        }

        if (interaction.isModalSubmit() && interaction.customId.startsWith('embed:modal:')) {
            const channelId = interaction.customId.slice('embed:modal:'.length);
            const existing = (interaction.message?.embeds || []).map(item => EmbedBuilder.from(item));
            if (!existing.length) return interaction.reply({ content: '❌ 這份 Embed 預覽已失效，請重新使用 /embed。', flags: [MessageFlags.Ephemeral] });

            try {
                const added = getEmbedFromModal(interaction.fields, existing.length, interaction);
                const finalEmbeds = [...existing, added];
                const total = finalEmbeds.reduce((sum, embed) => sum + getEmbedTextLength(embed), 0);
                if (finalEmbeds.length > 10) throw new Error('單次訊息最多只能包含 10 張 Embed。');
                if (total > 6000) throw new Error('所有卡片的文字總長度超過 Discord 的 6000 字元限制。');

                await interaction.update({
                    content: '✨ **Embed 卡片預覽**\n目前 ' + finalEmbeds.length + '/10 張。可繼續追加卡片，確認外觀後再發送到指定頻道。',
                    embeds: finalEmbeds,
                    components: createEmbedControls(channelId, finalEmbeds.length)
                });
            } catch (error) {
                console.error('追加 Embed 卡片失敗:', error);
                await interaction.reply({ content: '❌ ' + (error.message || '追加卡片時發生錯誤。'), flags: [MessageFlags.Ephemeral] }).catch(() => null);
            }
        }
    }
};