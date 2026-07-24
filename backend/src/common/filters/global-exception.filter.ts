import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

export interface ErrorMetricRecord {
  path: string;
  method: string;
  statusCode: number;
  message: string;
  timestamp: string;
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);
  private static readonly recentErrors: ErrorMetricRecord[] = [];

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? exception.getResponse()
        : (exception as Error)?.message || 'Internal Server Error';

    const formattedMessage =
      typeof message === 'object' && message !== null && 'message' in message
        ? (message as any).message
        : message;

    const errorPayload = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      error: formattedMessage,
    };

    // Log structured error for backend monitoring
    this.logger.error(
      `[HTTP ${request.method} ${request.url}] Status ${status}: ${JSON.stringify(formattedMessage)}`,
      (exception as Error)?.stack,
    );

    // Store in recent error metric queue
    GlobalExceptionFilter.recentErrors.unshift({
      path: request.url,
      method: request.method,
      statusCode: status,
      message: String(formattedMessage),
      timestamp: errorPayload.timestamp,
    });

    if (GlobalExceptionFilter.recentErrors.length > 50) {
      GlobalExceptionFilter.recentErrors.pop();
    }

    response.status(status).json(errorPayload);
  }

  static getRecentErrors(): ErrorMetricRecord[] {
    return GlobalExceptionFilter.recentErrors;
  }
}
