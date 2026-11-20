import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class PaymentsService {
  private readonly whatsappPhone: string;
  private readonly origin: string;

  constructor(config: ConfigService) {
    this.whatsappPhone = config.get<string>('WHATSAPP_PHONE', '');
    this.origin = config.get<string>('CLIENT_ORIGIN', 'http://localhost:5173');
  }

  configuration() {
    return {
      provider: 'whatsapp' as const,
      whatsappPhone: this.whatsappPhone,
    };
  }

  generateWhatsAppLink(receiptNumber: string, totalCents: number): string {
    const amount = (totalCents / 100).toFixed(2);
    const text = encodeURIComponent(
      `مرحباً، أريد الدفع لطلب رقم ${receiptNumber} بمبلغ $${amount}. سأرفع إثبات الدفع على الموقع.`,
    );
    if (this.whatsappPhone) {
      return `https://wa.me/${this.whatsappPhone}?text=${text}`;
    }
    return `https://wa.me/?text=${text}`;
  }
}
