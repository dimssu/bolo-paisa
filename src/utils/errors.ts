export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export class RazorpayApiError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'RazorpayApiError';
  }
}

export class RazorpaySignatureError extends Error {
  constructor(message = 'Razorpay signature mismatch') {
    super(message);
    this.name = 'RazorpaySignatureError';
  }
}
