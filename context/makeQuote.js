const {
    ContextMenuCommandBuilder,
    ApplicationCommandType,
    AttachmentBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const path = require('node:path');
const fs = require('node:fs');

const fontPath = path.join(__dirname, '../../NotoSansTC-Bold.ttf');
let fontFamily = 'sans-serif';
if (fs.existsSync(fontPath)) {
    try {
        GlobalFonts.registerFromPath(fontPath, 'YinMiaoQuote');
        fontFamily = 'YinMiaoQuote';
    } catch (e) { }
}

// 自動換行計算函式
function wrapText(ctx, text, maxWidth) {
    const paragraphs = String(text).split('\n');
    const lines = [];

    for (const para of paragraphs) {
        if (!para) {
            lines.push('');
            continue;
        }
        let currentLine = '';
        for (const char of para) {
            const testLine = currentLine + char;
            if (ctx.measureText(testLine).width > maxWidth && currentLine !== '') {
                lines.push(currentLine);
                currentLine = char;
            } else {
                currentLine = testLine;
            }
        }
        if (currentLine) lines.push(currentLine);
    }
    return lines.slice(0, 6); // 最多顯示 6 行避免超出畫布
}

module.exports = {
    category: 'Fun',
    data: new ContextMenuCommandBuilder()
        .setName('Make it a Quote')
        .setType(ApplicationCommandType.Message)
        .setDMPermission(false),

    async execute(interaction) {
        await interaction.deferReply();

        try {
            const targetMessage = interaction.targetMessage;
            const author = targetMessage.author;
            const member = interaction.guild
                ? await interaction.guild.members.fetch(author.id).catch(() => null)
                : null;

            const displayName = member ? member.displayName : author.username;
            const username = author.username;
            const rawContent = (targetMessage.cleanContent || '').trim();

            if (!rawContent) {
                return await interaction.editReply({
                    content: '❌ 這則訊息沒有文字內容可以製作成名言喵！'
                });
            }

            // 1. 建立 1200 x 630 畫布
            const W = 1200;
            const H = 630;
            const canvas = createCanvas(W, H);
            const ctx = canvas.getContext('2d');

            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            // 填滿純黑背景
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, W, H);

            // 2. 載入並繪製左側頭像（轉灰階）
            const avatarAreaW = 620;
            try {
                const avatarUrl = author.displayAvatarURL({ extension: 'png', size: 1024 });
                const avatarImg = await loadImage(avatarUrl);

                // 建立離屏畫布將頭像轉為黑白灰階
                const offCanvas = createCanvas(avatarAreaW, H);
                const offCtx = offCanvas.getContext('2d');
                offCtx.drawImage(avatarImg, 0, 0, avatarAreaW, H);

                const imgData = offCtx.getImageData(0, 0, avatarAreaW, H);
                const data = imgData.data;
                for (let i = 0; i < data.length; i += 4) {
                    const gray = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
                    data[i] = gray;
                    data[i + 1] = gray;
                    data[i + 2] = gray;
                }
                offCtx.putImageData(imgData, 0, 0);

                ctx.drawImage(offCanvas, 0, 0);
            } catch (e) { }

            // 3. 左側頭像向右黑色漸層融合遮罩（還原圖片右側淡入純黑效果）
            const fadeGrad = ctx.createLinearGradient(260, 0, 620, 0);
            fadeGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
            fadeGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.78)');
            fadeGrad.addColorStop(1, 'rgba(0, 0, 0, 1)');
            ctx.fillStyle = fadeGrad;
            ctx.fillRect(260, 0, 360, H);

            // 4. 繪製右側名言文字與署名
            const textCenterX = 870;
            const maxTextWidth = 540;

            // 依字數自動調整主文大小
            let mainFontSize = 52;
            if (rawContent.length > 60) mainFontSize = 34;
            else if (rawContent.length > 30) mainFontSize = 42;

            ctx.font = `bold ${mainFontSize}px "${fontFamily}", sans-serif`;
            const lines = wrapText(ctx, rawContent, maxTextWidth);
            const lineHeight = Math.round(mainFontSize * 1.32);

            const totalTextHeight = lines.length * lineHeight + 85;
            let currentY = Math.max(120, Math.round((H - totalTextHeight) / 2) + mainFontSize);

            // 主名言內容
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            for (const line of lines) {
                ctx.fillText(line, textCenterX, currentY, maxTextWidth);
                currentY += lineHeight;
            }

            // 顯示名稱（斜體效果）
            currentY += 16;
            ctx.fillStyle = '#E5E7EB';
            ctx.font = `italic 28px "${fontFamily}", sans-serif`;
            ctx.fillText(`- ${displayName}`, textCenterX, currentY, maxTextWidth);

            // @username
            currentY += 34;
            ctx.fillStyle = '#9CA3AF';
            ctx.font = `20px "${fontFamily}", sans-serif`;
            ctx.fillText(`@${username}`, textCenterX, currentY, maxTextWidth);

            // 右下角機器人浮水印
            ctx.fillStyle = '#6B7280';
            ctx.textAlign = 'right';
            ctx.font = `18px "${fontFamily}", sans-serif`;
            ctx.fillText(interaction.client.user.username, W - 28, H - 24);

            const attachment = new AttachmentBuilder(canvas.toBuffer('image/png'), {
                name: 'quote.png'
            });

            // 5. 附帶「Remove my Quote」刪除按鈕
            const deleteBtnId = `quote_del_${interaction.user.id}_${author.id}`;
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(deleteBtnId)
                    .setLabel('Remove my Quote')
                    .setEmoji('🗑️')
                    .setStyle(ButtonStyle.Secondary)
            );

            const replyMsg = await interaction.editReply({
                content: `[Jump to original message](${targetMessage.url})`,
                files: [attachment],
                components: [row]
            });

            // 監聽刪除按鈕（僅限製作人或原訊息作者可刪除）
            const collector = replyMsg.createMessageComponentCollector({ time: 300000 });
            collector.on('collect', async btn => {
                if (btn.user.id !== interaction.user.id && btn.user.id !== author.id) {
                    return btn.reply({
                        content: '❌ 只有這則名言的作者或製作者可以刪除它喵！',
                        ephemeral: true
                    });
                }
                collector.stop('deleted');
                await replyMsg.delete().catch(() => null);
            });

            collector.on('end', (_, reason) => {
                if (reason !== 'deleted') {
                    replyMsg.edit({ components: [] }).catch(() => null);
                }
            });

        } catch (error) {
            try {
                await interaction.editReply({
                    content: '❌ 製作名言圖片時發生錯誤，請稍後再試喵！'
                });
            } catch (e) { }
        }
    }
};
