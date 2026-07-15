const nodemailer = require('nodemailer');

const createTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASS,
    },
  });
};

const sendOTPEmail = async (email, otp, type = 'login') => {
  const transporter = createTransporter();
  const typeMessages = {
    login: 'login to your account',
    register: 'verify your account registration',
    reset: 'reset your password',
    verify: 'verify your email address',
  };
  const subject = `Your OTP for Anushrut Ayurveda - ${otp}`;
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8" />
      <style>
        body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 0; }
        .container { max-width: 500px; margin: 30px auto; background: #fff; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 15px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #2D6A4F, #1B4332); padding: 30px; text-align: center; }
        .header h1 { color: #fff; margin: 0; font-size: 22px; }
        .header p { color: #B7E4C7; margin: 5px 0 0; font-size: 13px; }
        .body { padding: 30px; }
        .otp-box { background: #f0faf4; border: 2px dashed #2D6A4F; border-radius: 8px; text-align: center; padding: 20px; margin: 20px 0; }
        .otp-code { font-size: 36px; font-weight: bold; color: #1B4332; letter-spacing: 8px; }
        .expiry { color: #666; font-size: 13px; margin-top: 8px; }
        .footer { background: #f4f4f4; padding: 15px; text-align: center; font-size: 12px; color: #888; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🌿 Anushrut Ayurveda</h1>
          <p>Maujpur, India — Ayurvedic Excellence</p>
        </div>
        <div class="body">
          <p>Dear Customer,</p>
          <p>Your One-Time Password (OTP) to <strong>${typeMessages[type] || 'proceed'}</strong> is:</p>
          <div class="otp-box">
            <div class="otp-code">${otp}</div>
            <div class="expiry">⏳ Valid for ${process.env.OTP_EXPIRES_MINUTES || 5} minutes only</div>
          </div>
          <p>If you did not request this OTP, please ignore this email or contact our support team.</p>
          <p>🙏 Thank you for choosing Anushrut Ayurveda</p>
        </div>
        <div class="footer">
          © ${new Date().getFullYear()} Anushrut Ayurveda, Maujpur, India. All rights reserved.
        </div>
      </div>
    </body>
    </html>
  `;
  await transporter.sendMail({ from: `"Anushrut Ayurveda" <${process.env.GMAIL_USER}>`, to: email, subject, html });
};

const sendOrderConfirmationEmail = async (email, order, userName) => {
  const transporter = createTransporter();
  const itemRows = order.items.map(item =>
    `<tr><td>${item.name}</td><td style="text-align:center">${item.quantity}</td><td style="text-align:right">₹${item.price}</td></tr>`
  ).join('');

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; background: #f4f4f4; }
        .container { max-width: 600px; margin: 30px auto; background: #fff; border-radius: 10px; overflow: hidden; }
        .header { background: linear-gradient(135deg, #2D6A4F, #1B4332); padding: 25px; text-align: center; color: #fff; }
        .body { padding: 25px; }
        table { width: 100%; border-collapse: collapse; margin: 15px 0; }
        th { background: #2D6A4F; color: #fff; padding: 10px; text-align: left; }
        td { padding: 10px; border-bottom: 1px solid #eee; }
        .total { font-weight: bold; font-size: 16px; }
        .footer { background: #f4f4f4; padding: 15px; text-align: center; font-size: 12px; color: #888; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🌿 Order Confirmed!</h1>
          <p>Order #${order.orderNumber}</p>
        </div>
        <div class="body">
          <p>Dear ${userName},</p>
          <p>Thank you for your order. We have received your order and it is being processed.</p>
          <table>
            <thead><tr><th>Product</th><th>Qty</th><th>Price</th></tr></thead>
            <tbody>${itemRows}</tbody>
          </table>
          <p>Subtotal: ₹${order.subtotal}</p>
          <p>Tax (GST): ₹${order.taxAmount}</p>
          <p>Shipping: ₹${order.shippingCharges}</p>
          ${order.couponDiscount > 0 ? `<p>Coupon Discount: -₹${order.couponDiscount}</p>` : ''}
          <p class="total">Total: ₹${order.totalAmount}</p>
          <p>Payment Method: ${order.paymentMethod.toUpperCase()}</p>
          <p>🙏 Thank you for choosing Anushrut Ayurveda</p>
        </div>
        <div class="footer">© ${new Date().getFullYear()} Anushrut Ayurveda, Maujpur, India</div>
      </div>
    </body>
    </html>
  `;
  await transporter.sendMail({ from: `"Anushrut Ayurveda" <${process.env.GMAIL_USER}>`, to: email, subject: `Order Confirmed - #${order.orderNumber}`, html });
};

module.exports = { sendOTPEmail, sendOrderConfirmationEmail };
