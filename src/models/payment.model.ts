import { Schema, model, type InferSchemaType, type Model } from 'mongoose';

export const PAYMENT_STATUSES = ['created', 'paid', 'failed', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

const customerSchema = new Schema(
  {
    name: { type: String },
    email: { type: String },
    contact: { type: String },
  },
  { _id: false },
);

const paymentSchema = new Schema(
  {
    source_id: { type: String, required: true, index: true },
    razorpay_order_id: { type: String, required: true, unique: true },
    razorpay_payment_id: { type: String },
    amount_paise: { type: Number, required: true, min: 100 },
    currency: { type: String, required: true, default: 'INR' },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      required: true,
      default: 'created',
    },
    receipt: { type: String, required: true },
    customer: { type: customerSchema },
    metadata: { type: Schema.Types.Mixed },
    error_code: { type: String },
    error_description: { type: String },
    refund_id: { type: String },
    captured_at: { type: Date },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    collection: 'payments',
  },
);

paymentSchema.index({ source_id: 1, created_at: -1 });
paymentSchema.index({ source_id: 1, status: 1 });

export type PaymentDoc = InferSchemaType<typeof paymentSchema> & { _id: unknown };

export const Payment: Model<PaymentDoc> =
  (global as { __PaymentModel?: Model<PaymentDoc> }).__PaymentModel ??
  model<PaymentDoc>('Payment', paymentSchema);

(global as { __PaymentModel?: Model<PaymentDoc> }).__PaymentModel = Payment;
