import mongoose from 'mongoose';
import { ConversationModel, type ConversationDoc } from '../models/Conversation.js';
import { MessageModel } from '../models/Message.js';

export const conversationRepository = {
  async findOwnedById(conversationId: string, ownerId: string): Promise<ConversationDoc | null> {
    if (!mongoose.isValidObjectId(conversationId)) return null;
    return ConversationModel.findOne({ _id: conversationId, ownerId });
  },

  async syncConversationStats(conversationId: string): Promise<void> {
    const messages = await MessageModel.find({ conversationId }).sort({ createdAt: 1 }).lean();
    const last = messages[messages.length - 1];
    await ConversationModel.findByIdAndUpdate(conversationId, {
      messageCount: messages.length,
      lastMessagePreview: last
        ? last.content.replace(/[#`*]/g, '').slice(0, 160)
        : 'No messages yet — ask a question to begin.',
      updatedAt: new Date(),
    });
  },

  async deleteWithMessages(conversationId: string, ownerId: string): Promise<boolean> {
    if (!mongoose.isValidObjectId(conversationId)) return false;
    const conv = await ConversationModel.findOneAndDelete({ _id: conversationId, ownerId });
    if (!conv) return false;
    await MessageModel.deleteMany({ conversationId: conv._id, ownerId });
    return true;
  },
};
