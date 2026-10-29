/**
 * Policy drafts. "known" holds only what is verified (Nooma's own Instagram
 * statements, or facts about how this website is built). "needs" lists what
 * Nooma must supply — it renders as a visible checklist, never as invented policy.
 */
import { site } from '~/config/site';
import { formatPrice } from '~/lib/format';
import type { L10n } from './types';

export interface PolicyDoc {
  key: 'shipping' | 'returns' | 'privacy';
  known: L10n[];
  needs: L10n[];
}

/** What happens to the details typed at checkout depends on whether the admin database is connected. */
const orderDataNotes: L10n[] = site.backend
  ? [
      { ar: 'عند الضغط على «تأكيد الطلب» تُحفظ القطع وبيانات التوصيل في نظام الطلبات الخاص بنُومة (قاعدة بيانات Supabase) برقم طلب، ولا يطّلع عليها إلا فريق نُومة لتجهيز طلبك والتواصل معك.', en: 'When you tap “Confirm order”, the items and your delivery details are saved with an order number in Nooma’s order system (a Supabase database), seen only by the Nooma team to prepare your order and contact you.' },
      { ar: 'تُحفظ بيانات التوصيل أيضاً في متصفحك خلال الزيارة فقط حتى لا تكتبيها مرة أخرى، وتُمسح عند إغلاق الصفحة.', en: 'Your delivery details are also kept in your browser for this visit only, so you don’t have to type them again, and are cleared when you close the tab.' },
    ]
  : [
      { ar: 'لا يرسل الموقع بيانات التوصيل إلى أي خادم. تُحفظ مؤقتاً في متصفحك خلال الزيارة فقط حتى لا تكتبيها مرة أخرى، وتُمسح عند إغلاق الصفحة.', en: 'The website sends your delivery details to no server. They are kept in your browser for this visit only, so you don’t have to type them again, and are cleared when you close the tab.' },
    ];

const fee = site.commerce.delivery.omanFee;

export const policies: Record<PolicyDoc['key'], PolicyDoc> = {
  shipping: {
    key: 'shipping',
    known: [
      { ar: `التوصيل داخل عُمان: ${formatPrice(fee, 'ar')}`, en: `Delivery inside Oman: ${formatPrice(fee, 'en')}` },
      { ar: 'التوصيل خارج عُمان: نوصل لجميع دول العالم (كما ورد في حساب نُومة على إنستغرام)، ونتفق معك على رسوم التوصيل ومدته عبر الواتساب.', en: 'Delivery outside Oman: we deliver worldwide (as stated on Nooma’s Instagram), and agree the delivery fee and timing with you on WhatsApp.' },
      { ar: 'عند إرسال الطلب تختارين «داخل عُمان» أو «خارج عُمان». داخل عُمان تُضاف رسوم التوصيل إلى إجمالي رسالة الطلب.', en: 'When you send your order you choose “Inside Oman” or “Outside Oman”. Inside Oman, the delivery fee is added to the total in the order message.' },
    ],
    needs: [
      { ar: 'مدة تجهيز الطلب ومدة التوصيل المتوقعة', en: 'Order preparation time and expected delivery times' },
      { ar: 'شركات الشحن المستخدمة وإمكانية تتبّع الشحنة', en: 'Carriers used and whether tracking is available' },
    ],
  },
  returns: {
    key: 'returns',
    known: [
      { ar: 'لكل استفسار عن الاستبدال أو الإرجاع، تواصلي مع فريق نُومة عبر الواتساب.', en: 'For any exchange or return question, contact the Nooma team on WhatsApp.' },
    ],
    needs: [
      { ar: 'هل يتوفر الاستبدال؟ وهل يتوفر الإرجاع واسترداد المبلغ؟', en: 'Are exchanges offered? Are returns and refunds offered?' },
      { ar: 'المدة المسموحة بعد الاستلام', en: 'The allowed period after delivery' },
      { ar: 'شروط المنتج (غير مستخدم، بالبطاقة والتغليف…)', en: 'Item conditions (unworn, with tags and packaging…)' },
      { ar: 'من يتحمّل رسوم الشحن عند الاستبدال أو الإرجاع', en: 'Who pays shipping for exchanges or returns' },
      { ar: 'طريقة ومدة استرداد المبلغ', en: 'Refund method and timing' },
    ],
  },
  privacy: {
    key: 'privacy',
    known: [
      { ar: 'لا يحتاج الموقع إلى حساب أو تسجيل دخول.', en: 'The website needs no account or sign-in.' },
      { ar: 'محتويات الحقيبة تُحفظ في متصفحك على جهازك فقط (التخزين المحلي) إلى أن ترسلي طلبك.', en: 'Your bag is stored only in your browser on your device (local storage) until you send your order.' },
      { ar: 'لا يستخدم الموقع أدوات تحليل أو تتبّع أو إعلانات.', en: 'The website uses no analytics, tracking or advertising tools.' },
      { ar: 'عند الضغط على الواتساب أو البريد أو إنستغرام تنتقلين إلى تلك الخدمة، وتطبق سياساتها. رسالة الطلب تحتوي على القطع التي اخترتِها وبيانات التوصيل التي تكتبينها (الاسم والهاتف والبريد والمنطقة والعنوان)، وترسلينها أنتِ من الواتساب لديك إلى نُومة.', en: 'When you tap WhatsApp, email or Instagram you move to that service and its policies apply. The order message contains the items you chose and the delivery details you type (name, phone, email, area and address), and you send it yourself from your WhatsApp to Nooma.' },
      ...orderDataNotes,
      { ar: 'نموذج التواصل لا يرسل بياناتك إلى خادم؛ بل يفتح تطبيق البريد لديك.', en: 'The contact form sends nothing to a server; it opens your own email app.' },
    ],
    needs: [
      { ar: 'الاسم القانوني للنشاط التجاري وبيانات التواصل لطلبات الخصوصية', en: 'The business’s legal name and a contact for privacy requests' },
      { ar: 'مدة الاحتفاظ ببيانات الطلبات (في نظام الطلبات وفي الواتساب)', en: 'How long order details are kept (in the order system and on WhatsApp)' },
      { ar: 'مراجعة قانونية للنص النهائي', en: 'Legal review of the final text' },
    ],
  },
};
