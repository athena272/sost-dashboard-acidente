import { IsEmail, MaxLength } from 'class-validator';

export class UpdateUserEmailDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;
}
