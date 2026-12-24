import { ConversationType } from "@prisma/client";
import prisma from "../../../lib/prisma";
import { AppError } from "../../../common/errors/app-error";

export class ConversationRepository {
  // Find DM conversation by canonical unique key
  async findByCanonicalKey(canonicalDmKey: string) {
    return prisma.conversation.findUnique({
      where: { canonicalDmKey },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                imageUrl: true,
              },
            },
          },
        },
        messages: {
          orderBy: { sequence: "desc" },
          take: 1,
          select: {
            id: true,
            content: true,
            sequence: true,
            createdAt: true,
            senderId: true,
            type: true,
          },
        },
      },
    });
  }

  // Atomically create conversation and member records
  async createDirectConversation(
    workspaceId: string,
    canonicalDmKey: string,
    currentUserId: string,
    recipientUserId: string,
  ) {
    return prisma.conversation.create({
      data: {
        workspaceId,
        type: ConversationType.DIRECT,
        canonicalDmKey,
        createdById: currentUserId,
        members: {
          create: [
            { userId: currentUserId, role: "MEMBER" },
            { userId: recipientUserId, role: "MEMBER" },
          ],
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                imageUrl: true,
              },
            },
          },
        },
        messages: {
          take: 1,
        },
      },
    });
  }

  // List all conversations for a user in a workspace
  async findUserConversations(
    workspaceId: string,
    userId: string,
    type?: ConversationType,
  ) {
    return prisma.conversation.findMany({
      where: {
        workspaceId,
        ...(type ? { type } : {}),
        members: {
          some: {
            userId,
            leftAt: null,
          },
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                imageUrl: true,
              },
            },
          },
        },
        messages: {
          orderBy: { sequence: "desc" },
          take: 1,
          select: {
            id: true,
            content: true,
            sequence: true,
            createdAt: true,
            senderId: true,
            type: true,
          },
        },
      },
      orderBy: {
        updatedAt: "desc",
      },
    });
  }

  // Find a specific conversation by ID in a workspace
  async findById(conversationId: string, workspaceId: string) {
    return prisma.conversation.findFirst({
      where: {
        id: conversationId,
        workspaceId,
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                imageUrl: true,
              },
            },
          },
        },
      },
    });
  }

  async findExistingMessage(senderId: string, clientMessageId: string) {
    return prisma.message.findUnique({
      where: {
        senderId_clientMessageId: {
          senderId,
          clientMessageId,
        },
      },
      include: {
        attachments: true,
        sender: {
          select: {
            id: true,
            name: true,
            email: true,
            imageUrl: true,
          },
        },
      },
    });
  }

  async createMessageWithSequence(data: {
    conversationId: string;
    senderId: string;
    clientMessageId: string;
    content: string;
    uploadIds: string[];
  }) {
    return prisma.$transaction(async (tx) => {
      const allowed = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT cm.id FROM "ConversationMember" cm
        JOIN "Conversation" c ON c.id = cm."conversationId"
        JOIN "WorkspaceMember" wm ON wm."workspaceId" = c."workspaceId" AND wm."userId" = cm."userId"
        WHERE cm."conversationId" = ${data.conversationId}
          AND cm."userId" = ${data.senderId} AND cm."leftAt" IS NULL
        FOR SHARE OF cm, wm
      `;
      if (allowed.length === 0) throw new AppError(403, "NOT_CONVERSATION_MEMBER");

      const updatedConv = await tx.conversation.update({
        where: { id: data.conversationId },
        data: {
          lastSequence: { increment: 1 },
        },
        select: {
          lastSequence: true,
        },
      });

      const message = await tx.message.create({
        data: {
          conversationId: data.conversationId,
          senderId: data.senderId,
          clientMessageId: data.clientMessageId,
          content: data.content,
          sequence: updatedConv.lastSequence,
          type: data.uploadIds.length > 0 ? "MEDIA" : "TEXT",
        },
        include: {
          sender: {
            select: {
              id: true,
              name: true,
              email: true,
              imageUrl: true,
            },
          },
        },
      });

      for (const uploadId of data.uploadIds) {
        const intent = await tx.uploadIntent.findUnique({ where: { id: uploadId } });
        if (
          !intent ||
          intent.conversationId !== data.conversationId ||
          intent.ownerId !== data.senderId ||
          intent.status !== "READY" ||
          intent.expiresAt <= new Date() ||
          !intent.verifiedMimeType ||
          !intent.actualSizeBytes
        ) throw new AppError(409, "UPLOAD_NOT_READY");

        const claim = await tx.uploadIntent.updateMany({
          where: {
            id: uploadId,
            conversationId: data.conversationId,
            ownerId: data.senderId,
            status: "READY",
            expiresAt: { gt: new Date() },
            messageId: null,
          },
          data: { status: "ATTACHED", messageId: message.id },
        });
        if (claim.count !== 1) throw new AppError(409, "UPLOAD_ALREADY_CLAIMED");

        await tx.messageAttachment.create({
          data: {
            messageId: message.id,
            storageKey: intent.finalKey,
            storageProvider: intent.storageProvider,
            bucket: intent.bucket,
            region: intent.region,
            fileName: intent.fileName,
            mimeType: intent.verifiedMimeType,
            sizeBytes: intent.actualSizeBytes,
          },
        });
      }

      return tx.message.findUniqueOrThrow({
        where: { id: message.id },
        include: {
          sender: {
            select: { id: true, name: true, email: true, imageUrl: true },
          },
          attachments: true,
        },
      });
    });
  }

  async findMessagesByCursor(params: {
    conversationId: string;
    beforeSequence?: number;
    limit: number;
  }) {
    const take = params.limit + 1;
    const messages = await prisma.message.findMany({
      where: {
        conversationId: params.conversationId,
        deletedAt: null,
        ...(params.beforeSequence !== undefined
          ? { sequence: { lt: params.beforeSequence } }
          : {}),
      },
      orderBy: { sequence: "desc" },
      take,
      include: {
        attachments: true,
        sender: {
          select: {
            id: true,
            name: true,
            email: true,
            imageUrl: true,
          },
        },
      },
    });

    const hasMore = messages.length > params.limit;
    const resultMessages = hasMore ? messages.slice(0, params.limit) : messages;
    const nextCursor =
      hasMore && resultMessages.length > 0
        ? resultMessages[resultMessages.length - 1].sequence
        : null;

    return {
      messages: resultMessages,
      nextCursor,
      hasMore,
    };
  }

  async updateLastReadSequence(
    conversationId: string,
    userId: string,
    sequence: number,
  ) {
    const rows = await prisma.$queryRaw<
      Array<{
        id: string;
        conversationId: string;
        userId: string;
        lastReadSequence: number;
      }>
    >`
      UPDATE "ConversationMember"
      SET "lastReadSequence" = GREATEST("lastReadSequence", ${sequence}::integer)
      WHERE "conversationId" = ${conversationId} AND "userId" = ${userId} AND "leftAt" IS NULL
      RETURNING id, "conversationId", "userId", "lastReadSequence";
    `;

    return rows[0] ?? null;
  }
}
