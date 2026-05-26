import { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const processedEventSchema = new Schema(
  {
    event_id: { type: String, required: true, unique: true },
    type: { type: String, required: true },
    received_at: { type: Date, required: true, default: () => new Date() },
  },
  {
    collection: 'processed_events',
    versionKey: false,
  },
);

export type ProcessedEventDoc = InferSchemaType<typeof processedEventSchema> & {
  _id: unknown;
};

export const ProcessedEvent: Model<ProcessedEventDoc> =
  (global as { __ProcessedEventModel?: Model<ProcessedEventDoc> }).__ProcessedEventModel ??
  model<ProcessedEventDoc>('ProcessedEvent', processedEventSchema);

(global as { __ProcessedEventModel?: Model<ProcessedEventDoc> }).__ProcessedEventModel =
  ProcessedEvent;
