import nodemailer from 'nodemailer';
import { EMAIL_CONFIG } from './constants';

// 邮件传输器配置
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.qq.com',
  port: parseInt(process.env.SMTP_PORT || '465'),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.MY_MAIL || '3535427353@qq.com',
    pass: process.env.MAIL_CODE || 'wyraqplsvummcjbf'
  }
});

// 邮件模板
const emailTemplates = {
  verification: (code: string) => ({
    subject: EMAIL_CONFIG.VERIFICATION_SUBJECT,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">INNOX Trading System</h2>
        <h3 style="color: #666;">邮箱验证</h3>
        <p>感谢您注册 INNOX Trading System！</p>
        <p>请使用以下验证码完成邮箱验证：</p>
        <div style="background-color: #f5f5f5; padding: 20px; text-align: center; margin: 20px 0;">
          <h1 style="color: #007bff; font-size: 32px; margin: 0;">${code}</h1>
        </div>
        <p>验证码有效期为 1 小时。</p>
        <p>如果这不是您的操作，请忽略此邮件。</p>
        <hr style="margin: 30px 0;">
        <p style="color: #999; font-size: 12px;">
          此邮件由系统自动发送，请勿回复。
        </p>
      </div>
    `
  }),
  
  passwordReset: (token: string) => ({
    subject: EMAIL_CONFIG.PASSWORD_RESET_SUBJECT,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">INNOX Trading System</h2>
        <h3 style="color: #666;">密码重置</h3>
        <p>您请求重置密码。</p>
        <p>请点击以下链接重置密码：</p>
        <div style="background-color: #f5f5f5; padding: 20px; text-align: center; margin: 20px 0;">
          <a href="${process.env.NEXT_PUBLIC_APP_URL}/auth/reset-password?token=${token}" 
             style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px;">
            重置密码
          </a>
        </div>
        <p>链接有效期为 1 小时。</p>
        <p>如果这不是您的操作，请忽略此邮件。</p>
        <hr style="margin: 30px 0;">
        <p style="color: #999; font-size: 12px;">
          此邮件由系统自动发送，请勿回复。
        </p>
      </div>
    `
  }),
  
  welcome: (firstName: string) => ({
    subject: 'INNOX Trading - 欢迎加入！',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">INNOX Trading System</h2>
        <h3 style="color: #666;">欢迎加入！</h3>
        <p>亲爱的 ${firstName}，</p>
        <p>欢迎您加入 INNOX Trading System！</p>
        <p>您的账户已成功创建，现在可以开始使用我们的交易分析功能了。</p>
        <div style="background-color: #f5f5f5; padding: 20px; margin: 20px 0;">
          <h4>主要功能：</h4>
          <ul>
            <li>📊 交易数据分析</li>
            <li>🤖 AI 智能分析</li>
            <li>📈 实时市场监控</li>
            <li>📋 交易记录管理</li>
          </ul>
        </div>
        <p>如有任何问题，请随时联系我们的客服团队。</p>
        <hr style="margin: 30px 0;">
        <p style="color: #999; font-size: 12px;">
          此邮件由系统自动发送，请勿回复。
        </p>
      </div>
    `
  })
};

// 发送邮件函数
export const sendEmail = async (to: string, template: keyof typeof emailTemplates, data: any) => {
  try {
    const emailContent = emailTemplates[template](data);
    
    const mailOptions = {
      from: `"${EMAIL_CONFIG.FROM_NAME}" <${EMAIL_CONFIG.FROM_EMAIL}>`,
      to,
      subject: emailContent.subject,
      html: emailContent.html
    };
    
    const result = await transporter.sendMail(mailOptions);
    console.log('✅ 邮件发送成功:', result.messageId);
    return { success: true, messageId: result.messageId };
    
  } catch (error) {
    console.error('❌ 邮件发送失败:', error);
    return { success: false, error: error instanceof Error ? error.message : '邮件发送失败' };
  }
};

// 发送验证邮件
export const sendVerificationEmail = async (email: string, code: string) => {
  return sendEmail(email, 'verification', code);
};

// 发送密码重置邮件
export const sendPasswordResetEmail = async (email: string, token: string) => {
  return sendEmail(email, 'passwordReset', token);
};

// 发送欢迎邮件
export const sendWelcomeEmail = async (email: string, firstName: string) => {
  return sendEmail(email, 'welcome', firstName);
};

// 验证邮件配置
export const verifyEmailConfig = async () => {
  try {
    await transporter.verify();
    console.log('✅ 邮件配置验证成功');
    return true;
  } catch (error) {
    console.error('❌ 邮件配置验证失败:', error);
    return false;
  }
};