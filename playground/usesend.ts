import UseSendDriver from '../src/drivers/usesend';
import { createUnmail } from '../src';

import dotenv from 'dotenv';
dotenv.config();

const TEST_TARGET_EMAIL = process.env.TEST_TARGET_EMAIL!;

const KEY = process.env.USEND_TOKEN!;
const DOMAIN = process.env.USEND_DOMAIN!;

if (!KEY) {
  throw new Error('USEND_TOKEN is not set');
}

if (!DOMAIN) {
  throw new Error('USEND_DOMAIN is not set');
}

if (!TEST_TARGET_EMAIL) {
  throw new Error('TEST_TARGET_EMAIL is not set');
}

const driver = new UseSendDriver({
  token: KEY,
});

const mailer = await createUnmail({
  driver,
});

const r1 = mailer.sendMail({
  from: { email: `test-unmail@${DOMAIN}`, name: 'Unmail by Unproducts' },
  subject: 'This is test email from UseSend',
  to: [{ email: TEST_TARGET_EMAIL }],
  text: 'This is test email from UseSend',
});

const r2 = mailer.sendMail({
  from: { email: `test-unmail@${DOMAIN}` },
  subject: 'This is HTML test email from UseSend',
  to: [{ email: TEST_TARGET_EMAIL }],
  html: '<b>This is test email from UseSend</b>',
});

const r3 = mailer.sendMail({
  from: { email: `test-unmail@${DOMAIN}` },
  subject: 'This is template test email from UseSend',
  to: [{ email: TEST_TARGET_EMAIL }],
  templateId: 'your-template-id-here',
  templateData: [
    {
      email: TEST_TARGET_EMAIL,
      data: { name: 'John Doe', account_name: "John's Account" },
    },
  ],
});

console.log(await Promise.all([r1, r2, r3]));
