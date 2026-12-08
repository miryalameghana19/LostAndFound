import { UserModel, type IUser, type UserRole } from '../models/User.model.js';

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  profileImageUrl?: string;
  role?: UserRole;
}

export const userRepository = {
  async findByEmail(email: string, includePasswordHash = false): Promise<IUser | null> {
    const query = UserModel.findOne({ email: email.toLowerCase().trim() });
    if (includePasswordHash) {
      query.select('+passwordHash');
    }
    return query.exec();
  },

  async findById(id: string): Promise<IUser | null> {
    return UserModel.findById(id).exec();
  },

  async create(data: CreateUserInput): Promise<IUser> {
    const user = new UserModel({
      ...data,
      email: data.email.toLowerCase().trim()
    });
    return user.save();
  }
};
