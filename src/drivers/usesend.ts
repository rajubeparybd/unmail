import axios, { AxiosError } from 'axios';

import { defineUnmailDriver } from './internal/abstract';
import { SendMailOptions } from './internal/types';
import {
  AuthenticationOptions,
  DEFAULT_PAYLOAD_MODIFIER,
  mailStringFromIdentity,
  PayloadModifier,
} from './internal/utils';
import { makeProcessingErrorComposer } from './internal/error';

export type UseSendDriverOptions = AuthenticationOptions & {
  baseURL?: string;
};

export default defineUnmailDriver<UseSendDriverOptions>((driverOptions) => {
  const composeProcessingError = makeProcessingErrorComposer('usesend');

  let modifyApiPayload = DEFAULT_PAYLOAD_MODIFIER;
  const setPayloadModifier = (payloadModifier: PayloadModifier) => {
    modifyApiPayload = payloadModifier;
  };

  const apiClient = axios.create({
    baseURL: driverOptions.baseURL || 'https://app.usesend.com/api',
    headers: {
      Authorization: `Bearer ${driverOptions.token}`,
      'Content-Type': 'application/json',
    },
  });

  const sendMail = async (options: SendMailOptions) => {
    // Check attachment limit (usesend allows max 10 attachments)
    if (options.attachments && options.attachments.length > 10) {
      throw composeProcessingError('usesend allows maximum 10 attachments per email');
    }

    const from = mailStringFromIdentity(options.from);

    // Prepare the payload for UseSend API
    let payload: any = {
      from,
      to: options.to.map(mailStringFromIdentity),
    };

    if (options.subject) {
      payload.subject = options.subject;
    }

    if (options.cc && options.cc.length > 0) {
      payload.cc = options.cc.map(mailStringFromIdentity);
    }

    if (options.bcc && options.bcc.length > 0) {
      payload.bcc = options.bcc.map(mailStringFromIdentity);
    }

    if (options.replyTo) {
      payload.replyTo = mailStringFromIdentity(options.replyTo);
    }

    if (options.html) {
      payload.html = options.html;
    } else if (options.text) {
      payload.text = options.text;
    }

    // Handle template and variables
    if (options.templateId) {
      payload.templateId = options.templateId;
      
      // Map templateData to variables for usesend
      if (options.templateData && options.templateData.length > 0) {
        // Convert templateData to variables object format
        payload.variables = {};
        for (const templateItem of options.templateData) {
          // Merge all data into a single variables object
          // UseSend API appears to expect a single variables object
          Object.assign(payload.variables, templateItem.data);
        }
      }
    }

    if (options.headers) {
      payload.headers = options.headers;
    }

    if (options.attachments && options.attachments.length > 0) {
      payload.attachments = options.attachments.map((a) => {
        const attachment: any = {
          filename: a.filename,
        };

        // Convert content to base64 string
        if (a.hostedPath) {
          // UseSend doesn't support hosted paths directly, so we'd need to download first
          throw composeProcessingError('usesend does not support hosted attachments directly. Please provide attachment content as base64 or string.');
        } else {
          attachment.content = Buffer.isBuffer(a.content)
            ? a.content.toString('base64')
            : Buffer.from(a.content).toString('base64');
        }

        return attachment;
      });
    }

    payload = modifyApiPayload(payload);

    try {
      const apiResponse = await apiClient.post('/v1/emails', payload);

      if (apiResponse.data && apiResponse.data.emailId) {
        return {
          success: true,
          code: apiResponse.status,
          error: undefined,
          message: apiResponse.data.emailId,
        };
      } else {
        return {
          success: false,
          code: apiResponse.status,
          message: 'No emailId returned from UseSend API',
          error: undefined,
        };
      }
    } catch (error) {
      const e = error as AxiosError;
      if (e.response?.data) {
        const errorData = e.response.data as any;
        const errorMessage = errorData.message || e.message;

        return {
          success: false,
          code: e.response.status || 500,
          message: errorMessage,
          error: e,
        };
      } else {
        return {
          success: false,
          code: 500,
          message: e.message,
          error: e,
        };
      }
    }
  };

  return {
    type: 'usesend',
    options: driverOptions,
    sendMail,
    setPayloadModifier,
  };
});
