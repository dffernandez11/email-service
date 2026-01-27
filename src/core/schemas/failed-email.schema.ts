import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({
  collection: 'failed_emails',
  timestamps: true,
})
export class FailedEmail extends Document {
  @Prop({ required: true })
  recipient: string;

  @Prop()
  subject: string;

  @Prop()
  body: string;

  @Prop({ default: 0 })
  attempts: number;

  @Prop({ default: Date.now })
  failedAt: Date;

  @Prop({ default: 'UNKNOWN_ERROR' })
  reason: string;

  @Prop({ type: [String], default: [] })
  tags: string[];
}

export const FailedEmailSchema = SchemaFactory.createForClass(FailedEmail);
