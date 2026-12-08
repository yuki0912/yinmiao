const mongoose = require('mongoose');

const ticketSessionSchema = new mongoose.Schema({
    guildId: { type: String, required: true, index: true },
    channelId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    status: { type: String, enum: ['open', 'closed'], default: 'open' }
}, { timestamps: true });

module.exports = mongoose.models.TicketSession || mongoose.model('TicketSession', ticketSessionSchema);