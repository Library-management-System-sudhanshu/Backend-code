import { Request, Response } from 'express';
import { SaaSPlan } from '../models/saas-plan.model';

export const getSaaSPlans = async (req: Request, res: Response) => {
  try {
    const plans = await SaaSPlan.findAll({
      order: [['price', 'ASC']],
    });
    res.json(plans);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching SaaS plans', error });
  }
};

export const createSaaSPlan = async (req: Request, res: Response) => {
  try {
    // Only SUPER_ADMIN can reach here (protected by middleware)
    const {
      name,
      price,
      annualPrice,
      description,
      maxSeats,
      maxRooms,
      maxBranches,
      maxStaff,
      allowWhatsApp,
      isPopular,
      isHighlighted,
      features,
      durationDays = 30,
    } = req.body;

    const parsedMaxSeats =
      maxSeats !== undefined && maxSeats !== null && maxSeats !== ''
        ? Number(maxSeats)
        : -1;
    const parsedMaxRooms =
      maxRooms !== undefined && maxRooms !== null && maxRooms !== ''
        ? Number(maxRooms)
        : -1;
    const parsedMaxBranches =
      maxBranches !== undefined && maxBranches !== null && maxBranches !== ''
        ? Number(maxBranches)
        : 1;
    const parsedMaxStaff =
      maxStaff !== undefined && maxStaff !== null && maxStaff !== ''
        ? Number(maxStaff)
        : 1;

    if (
      (!Number.isInteger(parsedMaxSeats) || parsedMaxSeats < -1) ||
      (!Number.isInteger(parsedMaxRooms) || parsedMaxRooms < -1) ||
      (!Number.isInteger(parsedMaxBranches) || parsedMaxBranches < -1) ||
      (!Number.isInteger(parsedMaxStaff) || parsedMaxStaff < -1) ||
      !name ||
      price === undefined ||
      !Number.isInteger(durationDays) ||
      durationDays <= 0 ||
      !Number.isFinite(Number(price)) ||
      Number(price) < 0
    ) {
      return res.status(400).json({ message: 'Name and valid price are required' });
    }

    const plan = await SaaSPlan.create({
      name,
      price,
      annualPrice: annualPrice !== undefined && annualPrice !== null && annualPrice !== '' ? Number(annualPrice) : null,
      description,
      durationDays,
      maxSeats: parsedMaxSeats,
      maxRooms: parsedMaxRooms,
      maxBranches: parsedMaxBranches,
      maxStaff: parsedMaxStaff,
      allowWhatsApp: Boolean(allowWhatsApp),
      isPopular: Boolean(isPopular),
      isHighlighted: Boolean(isHighlighted),
      features: features || [],
      isActive: true,
    } as any);

    res.status(201).json(plan);
  } catch (error) {
    res.status(500).json({ message: 'Error creating SaaS plan', error });
  }
};

export const updateSaaSPlan = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      name,
      price,
      annualPrice,
      description,
      maxSeats,
      maxRooms,
      maxBranches,
      maxStaff,
      allowWhatsApp,
      isPopular,
      isHighlighted,
      features,
      isActive,
      durationDays,
    } = req.body;

    const parsedMaxSeats =
      maxSeats !== undefined && maxSeats !== null && maxSeats !== ''
        ? Number(maxSeats)
        : undefined;
    const parsedMaxRooms =
      maxRooms !== undefined && maxRooms !== null && maxRooms !== ''
        ? Number(maxRooms)
        : undefined;
    const parsedMaxBranches =
      maxBranches !== undefined && maxBranches !== null && maxBranches !== ''
        ? Number(maxBranches)
        : undefined;
    const parsedMaxStaff =
      maxStaff !== undefined && maxStaff !== null && maxStaff !== ''
        ? Number(maxStaff)
        : undefined;

    if (
      (durationDays !== undefined &&
        (!Number.isInteger(durationDays) || durationDays < 1)) ||
      (price !== undefined &&
        (!Number.isFinite(Number(price)) || Number(price) < 0)) ||
      (parsedMaxSeats !== undefined &&
        (!Number.isInteger(parsedMaxSeats) || parsedMaxSeats < -1)) ||
      (parsedMaxRooms !== undefined &&
        (!Number.isInteger(parsedMaxRooms) || parsedMaxRooms < -1)) ||
      (parsedMaxBranches !== undefined &&
        (!Number.isInteger(parsedMaxBranches) || parsedMaxBranches < -1)) ||
      (parsedMaxStaff !== undefined &&
        (!Number.isInteger(parsedMaxStaff) || parsedMaxStaff < -1))
    ) {
      return res
        .status(400)
        .json({ message: 'Invalid duration, price, room, branch, staff or seat limit' });
    }
    const plan = await SaaSPlan.findByPk(id as string);
    if (!plan) {
      return res.status(404).json({ message: 'SaaS plan not found' });
    }

    await plan.update({
      name,
      price,
      ...(annualPrice !== undefined ? { annualPrice: annualPrice !== null && annualPrice !== '' ? Number(annualPrice) : null } : {}),
      description,
      ...(parsedMaxSeats !== undefined ? { maxSeats: parsedMaxSeats } : {}),
      ...(parsedMaxRooms !== undefined ? { maxRooms: parsedMaxRooms } : {}),
      ...(parsedMaxBranches !== undefined ? { maxBranches: parsedMaxBranches } : {}),
      ...(parsedMaxStaff !== undefined ? { maxStaff: parsedMaxStaff } : {}),
      ...(allowWhatsApp !== undefined ? { allowWhatsApp: Boolean(allowWhatsApp) } : {}),
      ...(isPopular !== undefined ? { isPopular: Boolean(isPopular) } : {}),
      ...(isHighlighted !== undefined ? { isHighlighted: Boolean(isHighlighted) } : {}),
      ...(durationDays !== undefined ? { durationDays } : {}),
      features,
      isActive,
    } as any);

    res.json(plan);
  } catch (error) {
    res.status(500).json({ message: 'Error updating SaaS plan', error });
  }
};
