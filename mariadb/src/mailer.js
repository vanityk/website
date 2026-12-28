// 零相依性 Gmail SMTP (TLS 465) 寄信模組
// 請在 mariadb/.env 中設定：
//   GMAIL_USER=你的帳號@gmail.com
//   GMAIL_APP_PASSWORD=你的16位Gmail應用程式密碼
const tls = require('tls');

function encodeMimeHeader(text) {
  return `=?UTF-8?B?${Buffer.from(text, 'utf8').toString('base64')}?=`;
}

function isGmailConfigured() {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

function sendGmailCode({ to, code, displayName }) {
  const user = (process.env.GMAIL_USER || '').trim();
  const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');

  if (!user || !pass) {
    return Promise.resolve({ sent: false, reason: 'NOT_CONFIGURED' });
  }

  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      { host: 'smtp.gmail.com', port: 465, servername: 'smtp.gmail.com' },
      () => {}
    );
    socket.setTimeout(12000);

    let buffer = '';
    const queue = [];

    function waitResponse() {
      return new Promise((res, rej) => {
        queue.push({ res, rej });
      });
    }

    socket.on('data', chunk => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split('\r\n');
      buffer = lines.pop();
      for (const line of lines) {
        if (/^\d{3} /.test(line)) {
          const codeNum = parseInt(line.slice(0, 3), 10);
          const item = queue.shift();
          if (item) {
            if (codeNum >= 400) item.rej(new Error(`SMTP ${line}`));
            else item.res(line);
          }
        }
      }
    });

    socket.on('timeout', () => {
      socket.destroy();
      reject(new Error('Gmail SMTP 連線逾時'));
    });

    socket.on('error', err => {
      reject(err);
    });

    async function sendCmd(cmd) {
      socket.write(`${cmd}\r\n`);
      return waitResponse();
    }

    (async () => {
      try {
        await waitResponse(); // 220 Greeting
        await sendCmd('EHLO liujiao.local');
        await sendCmd('AUTH LOGIN');
        await sendCmd(Buffer.from(user, 'utf8').toString('base64'));
        await sendCmd(Buffer.from(pass, 'utf8').toString('base64'));
        await sendCmd(`MAIL FROM:<${user}>`);
        await sendCmd(`RCPT TO:<${to}>`);
        await sendCmd('DATA');

        const subject = encodeMimeHeader('【六腳：時光慢行】忘記密碼驗證碼');
        const bodyText = [
          `${displayName || '旅人'} 您好：`,
          '',
          '我們收到了您重設《六腳：時光慢行》帳號密碼的申請。',
          `您的 6 位數驗證碼為：${code}`,
          '',
          '此驗證碼將於 10 分鐘後失效。若非您本人操作，請忽略此信件。',
          '',
          '—— 六腳：時光慢行團隊',
        ].join('\r\n');

        const rawMessage = [
          `From: ${encodeMimeHeader('六腳：時光慢行')} <${user}>`,
          `To: <${to}>`,
          `Subject: ${subject}`,
          'MIME-Version: 1.0',
          'Content-Type: text/plain; charset="UTF-8"',
          'Content-Transfer-Encoding: base64',
          '',
          Buffer.from(bodyText, 'utf8').toString('base64'),
          '.',
        ].join('\r\n');

        await sendCmd(rawMessage);
        await sendCmd('QUIT').catch(() => {});
        socket.end();
        resolve({ sent: true });
      } catch (err) {
        socket.destroy();
        reject(err);
      }
    })();
  });
}

module.exports = { isGmailConfigured, sendGmailCode };
