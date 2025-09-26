import { User, IUser } from './User';
import mongoose from 'mongoose';

// 擴展靜態方法的接口
interface UserModelInterface extends mongoose.Model<IUser> {
  findByVerificationCode(code: string): Promise<IUser | null>;
  findByResetToken(token: string): Promise<IUser | null>;
  findByInviteCode(code: string): Promise<IUser | null>;
}

// 擴展UserModel，添加靜態方法
const UserModel = User as UserModelInterface;

// 添加根據邀請碼查找用戶的靜態方法
if (!UserModel.findByInviteCode) {
  UserModel.findByInviteCode = function(code: string): Promise<IUser | null> {
    return this.findOne({ inviteCode: code }).exec();
  };
}

export { UserModel }; 