import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { Bank } from './bank.entity';

@Injectable()
export class BankService {
  constructor(
    @InjectRepository(Bank)
    private readonly banks: Repository<Bank>,
  ) {}

  async findAll(activeOnly = false, currency?: 'MMK' | 'Baht' | 'USDT', network?: string): Promise<Bank[]> {
    const queryBuilder = this.banks.createQueryBuilder('bank');

    queryBuilder.where('bank.deletedAt IS NULL');

    if (activeOnly) {
      queryBuilder.andWhere('bank.isActive = :isActive', { isActive: true });
    }

    if (currency) {
      queryBuilder.andWhere('bank.currency = :currency', { currency });
    }

    // For USDT, filter by network if provided
    if (currency === 'USDT' && network) {
      queryBuilder.andWhere('bank.network = :network', { network });
    }

    queryBuilder.orderBy('bank.name', 'ASC');

    return queryBuilder.getMany();
  }

  async findOne(id: string): Promise<Bank> {
    const bank = await this.banks.findOne({
      where: { id, deletedAt: IsNull() },
    });

    if (!bank) {
      throw new NotFoundException(`Bank with ID ${id} not found`);
    }

    return bank;
  }

  async create(data: {
    name?: string;
    accountNumber: string;
    accountHolder?: string;
    network?: string;
    description?: string;
    logoUrl?: string;
    currency?: 'MMK' | 'Baht' | 'USDT';
  }): Promise<Bank> {
    const currency = data.currency || 'USDT';
    
    // For USDT, network is required instead of name and accountHolder
    if (currency === 'USDT') {
      if (!data.network) {
        throw new BadRequestException('Network is required for USDT');
      }
      // Use network as name for USDT banks
      const bank = this.banks.create({
        name: data.network,
        accountNumber: data.accountNumber,
        accountHolder: data.accountHolder || 'USDT Wallet',
        network: data.network,
        description: data.description,
        logoUrl: data.logoUrl,
        currency: currency,
        isActive: true,
      });
      return this.banks.save(bank);
    } else {
      // For MMK and Baht, name and accountHolder are required
      if (!data.name || !data.accountHolder) {
        throw new BadRequestException(
          'Name and account holder are required for MMK and Baht',
        );
      }
      const bank = this.banks.create({
        name: data.name,
        accountNumber: data.accountNumber,
        accountHolder: data.accountHolder,
        network: data.network,
        description: data.description,
        logoUrl: data.logoUrl,
        currency: currency,
        isActive: true,
      });
      return this.banks.save(bank);
    }
  }

  async update(
    id: string,
    data: {
      name?: string;
      accountNumber?: string;
      accountHolder?: string;
      network?: string;
      description?: string;
      logoUrl?: string;
      currency?: 'MMK' | 'Baht' | 'USDT';
      isActive?: boolean;
    },
  ): Promise<Bank> {
    const bank = await this.findOne(id);
    const currency = data.currency !== undefined ? data.currency : bank.currency;

    if (data.name !== undefined) bank.name = data.name;
    if (data.accountNumber !== undefined)
      bank.accountNumber = data.accountNumber;
    if (data.accountHolder !== undefined)
      bank.accountHolder = data.accountHolder;
    if (data.network !== undefined) {
      bank.network = data.network;
      // If currency is USDT and network is updated, update name too
      if (currency === 'USDT' && data.network) {
        bank.name = data.network;
      }
    }
    if (data.description !== undefined) bank.description = data.description;
    if (data.logoUrl !== undefined) bank.logoUrl = data.logoUrl;
    if (data.currency !== undefined) {
      bank.currency = data.currency;
      // If changing to USDT and network is provided, update name
      if (data.currency === 'USDT' && data.network) {
        bank.name = data.network;
      }
      // If changing from USDT to other currency, ensure name and accountHolder exist
      if (data.currency !== 'USDT' && !bank.name) {
        throw new BadRequestException('Name is required for MMK and Baht');
      }
    }
    if (data.isActive !== undefined) bank.isActive = data.isActive;

    return this.banks.save(bank);
  }

  async delete(id: string): Promise<void> {
    const bank = await this.findOne(id);
    await this.banks.softRemove(bank);
  }
}
