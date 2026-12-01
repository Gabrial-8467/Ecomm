import { DeliveryRepository } from './delivery.repository.js';
import { CreateDeliveryZoneInput, UpdateDeliveryZoneInput, PincodeValidationResult } from './delivery.types.js';
import { NotFoundError } from '../../utils/errors.js';

export class DeliveryService {
  private deliveryRepo = new DeliveryRepository();

  async getAllZones(includeInactive = false) {
    return this.deliveryRepo.findAllZones(includeInactive);
  }

  async validatePincode(
    pincode: string,
    context?: { city?: string; state?: string; source?: 'CHECK' | 'CHECKOUT' }
  ): Promise<PincodeValidationResult> {
    const zone = await this.deliveryRepo.findZoneByPincode(pincode);

    if (!zone) {
      await this.recordUnserviceableDemand({ pincode, ...context });
      return {
        serviceable: false,
        message: 'Sorry, we currently do not deliver to this pincode.',
      };
    }

    return {
      serviceable: true,
      zone: {
        id: zone.id,
        name: zone.name,
        city: zone.city,
        state: zone.state,
        deliveryCharge: Number(zone.deliveryCharge),
        minimumOrder: Number(zone.minimumOrder),
        estimatedDays: zone.estimatedDays,
      },
    };
  }

  async recordUnserviceableDemand(input: {
    pincode: string;
    city?: string;
    state?: string;
    source?: 'CHECK' | 'CHECKOUT';
  }) {
    try {
      await this.deliveryRepo.recordUnserviceableDemand(input);
    } catch (error) {
      console.error('Failed to record unserviceable pincode demand:', error);
    }
  }

  async getUnserviceableDemands(filters: { page?: number; limit?: number; search?: string }) {
    return this.deliveryRepo.findUnserviceableDemands(filters);
  }

  async dismissUnserviceableDemand(id: string) {
    const existing = await this.deliveryRepo.findDemandById(id);
    if (!existing) {
      throw new NotFoundError('Unserviceable pincode entry not found');
    }
    return this.deliveryRepo.deleteDemandById(id);
  }

  async createZone(input: CreateDeliveryZoneInput) {
    const created = await this.deliveryRepo.create(input);
    if (created.isActive && created.pincodes.length > 0) {
      await this.deliveryRepo.clearDemandByPincodes(created.pincodes);
    }
    return created;
  }

  async updateZone(id: string, input: UpdateDeliveryZoneInput) {
    const zone = await this.deliveryRepo.findById(id);
    if (!zone) {
      throw new NotFoundError('Delivery zone not found');
    }
    const updated = await this.deliveryRepo.update(id, input);
    if (updated.isActive && updated.pincodes.length > 0) {
      await this.deliveryRepo.clearDemandByPincodes(updated.pincodes);
    }
    return updated;
  }

  async deleteZone(id: string) {
    const zone = await this.deliveryRepo.findById(id);
    if (!zone) {
      throw new NotFoundError('Delivery zone not found');
    }
    return this.deliveryRepo.delete(id);
  }
}
