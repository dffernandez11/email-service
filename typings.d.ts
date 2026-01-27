import { SentMessageInfo } from 'nodemailer';

declare module 'nodemailer' {
  export interface SentMessageInfoWithResponse extends SentMessageInfo {
    response: string;
  }
}
