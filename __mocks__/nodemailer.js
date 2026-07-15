// Manual mock for nodemailer — auto-applied by Jest for all tests.
// Prevents real SMTP connections; records sent mail for assertions.
const sentMail = [];

module.exports = {
  createTransport: () => ({
    sendMail: async (opts) => {
      sentMail.push(opts);
      return { messageId: 'test-message-id', accepted: [opts.to] };
    },
  }),
  __sentMail: sentMail,
};
