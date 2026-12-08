import type { NotificationType } from '../../models/Notification.model.js';
import { notificationRepository } from '../../repositories/notification.repository.js';
import { notificationService } from '../../services/notification.service.js';

export interface NotificationAgentInput {
  recipientUserId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedReportOrMatchId?: string;
}

export const notificationAgent = {
  name: 'NotificationAgent' as const,

  async notifyUser(input: NotificationAgentInput): Promise<{
    created: boolean;
    deduplicated: boolean;
    notificationId: string;
    pushDelivered: boolean;
  }> {
    const duplicate = await notificationRepository.findDuplicate(
      input.recipientUserId,
      input.type,
      input.relatedReportOrMatchId
    );

    if (duplicate) {
      return {
        created: false,
        deduplicated: true,
        notificationId: duplicate._id.toString(),
        pushDelivered: false
      };
    }

    const { notification, pushResult } = await notificationService.createAndDispatch(input);
    return {
      created: true,
      deduplicated: false,
      notificationId: notification._id.toString(),
      pushDelivered: pushResult.delivered
    };
  }
};
