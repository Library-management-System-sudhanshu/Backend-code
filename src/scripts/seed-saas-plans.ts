import sequelize from '../config/database';
import { SaaSPlan } from '../models/saas-plan.model';
import { Op } from 'sequelize';

const tiers = [
  {
    name: 'Starter / Basic',
    lookupNames: ['Starter / Basic', 'Starter', 'Basic'],
    price: 299,
    annualPrice: 2990,
    durationDays: 30,
    maxSeats: 50,
    maxRooms: 2,
    maxBranches: 1,
    maxStaff: 1,
    allowWhatsApp: false,
    isPopular: false,
    isHighlighted: true,
    description: 'Everything you need to manage a small study hall without registers.',
    features: [
      'Single library branch with up to 50 physical seats',
      'Up to 2 rooms or floors',
      'Owner access plus 1 staff account',
      'Unlimited student records and custom shifts',
      'Visual seat availability and allocation',
      'Student registration and membership renewals',
      'Manual and QR-code attendance',
      'Fee tracking, pending dues and payment receipts',
      'Basic collection and occupancy reports',
      'Data export',
      'Standard support during business hours',
    ],
    isActive: true,
  },
  {
    name: 'Standard',
    lookupNames: ['Standard', 'Standard — New'],
    price: 449,
    annualPrice: 4490,
    durationDays: 30,
    maxSeats: 100,
    maxRooms: 3,
    maxBranches: 1,
    maxStaff: 2,
    allowWhatsApp: true,
    isPopular: false,
    isHighlighted: false,
    description: 'For established libraries that need more seats and easier student communication.',
    features: [
      'Everything in Starter',
      'Up to 100 physical seats across 3 rooms or floors',
      'Owner access plus 2 staff accounts',
      'Locker allocation and tracking',
      'Expense recording',
      'Attendance and fee collection reports',
      'WhatsApp announcements using paid message credits',
      'Assisted initial setup',
    ],
    isActive: true,
  },
  {
    name: 'Growth / Pro',
    lookupNames: ['Growth / Pro', 'Growth', 'Pro'],
    price: 599,
    annualPrice: 5990,
    durationDays: 30,
    maxSeats: 150,
    maxRooms: 5,
    maxBranches: 1,
    maxStaff: 4,
    allowWhatsApp: true,
    isPopular: true,
    isHighlighted: true,
    description: 'Automate renewals and manage your growing library with less daily effort.',
    features: [
      'Everything in Standard',
      'Up to 150 physical seats across 5 rooms or floors',
      'Owner access plus 4 staff accounts',
      'Staff access permissions',
      'Automated WhatsApp fee reminders and expiry alerts',
      'Scheduled student announcements',
      'Detailed attendance, collections and expense reports',
      'Member renewal and expiry tracking',
      'Priority support during business hours',
    ],
    isActive: true,
  },
  {
    name: 'Business',
    lookupNames: ['Business', 'Business — New'],
    price: 899,
    annualPrice: 8990,
    durationDays: 30,
    maxSeats: 300,
    maxRooms: 10,
    maxBranches: 2,
    maxStaff: 8,
    allowWhatsApp: true,
    isPopular: false,
    isHighlighted: true,
    description: 'Manage a large study hall or your second branch from one account.',
    features: [
      'Everything in Growth',
      'Up to 300 physical seats across 2 branches',
      'Up to 10 rooms or floors across the account',
      'Owner access plus 8 staff accounts',
      'Branch-specific staff permissions',
      'Branch-wise seat availability and collections',
      'Consolidated revenue and expense overview',
      'Branch-specific WhatsApp announcements',
      'Assisted spreadsheet import',
      'Priority support during business hours',
    ],
    isActive: true,
  },
  {
    name: 'Elite / Enterprise',
    lookupNames: ['Elite / Enterprise', 'Elite', 'Enterprise'],
    price: 1299,
    annualPrice: 12990,
    durationDays: 30,
    maxSeats: 500,
    maxRooms: 20,
    maxBranches: 5,
    maxStaff: 15,
    allowWhatsApp: true,
    isPopular: false,
    isHighlighted: false,
    description: 'Centralised control for owners running multiple study halls.',
    features: [
      'Everything in Business',
      'Up to 500 physical seats across 5 branches',
      'Up to 20 rooms or floors across the account',
      'Owner access plus 15 staff accounts',
      'Consolidated multi-branch dashboard',
      'Branch performance and collection comparisons',
      'Advanced reports and exports',
      'Library logo and branding on supported pages and receipts',
      'Assisted migration and scheduled staff training',
      'Priority support channel during business hours',
    ],
    isActive: true,
  },
];

async function seedSaaSPlans() {
  try {
    await sequelize.authenticate();
    console.log('[Seed] Database connected.');

    // Ensure all required columns exist
    await sequelize.query(
      'ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "maxRooms" integer DEFAULT -1;'
    );
    await sequelize.query(
      'ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "maxBranches" integer DEFAULT 1;'
    );
    await sequelize.query(
      'ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "maxStaff" integer DEFAULT 1;'
    );
    await sequelize.query(
      'ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "allowWhatsApp" boolean DEFAULT false;'
    );
    await sequelize.query(
      'ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "annualPrice" numeric DEFAULT NULL;'
    );
    await sequelize.query(
      'ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "isPopular" boolean DEFAULT false;'
    );
    await sequelize.query(
      'ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "isHighlighted" boolean DEFAULT false;'
    );

    for (const tier of tiers) {
      const existing = await SaaSPlan.findOne({
        where: {
          name: {
            [Op.in]: tier.lookupNames,
          },
        },
      });

      if (existing) {
        await existing.update({
          name: tier.name,
          price: tier.price,
          annualPrice: tier.annualPrice,
          durationDays: tier.durationDays,
          maxSeats: tier.maxSeats,
          maxRooms: tier.maxRooms,
          maxBranches: tier.maxBranches,
          maxStaff: tier.maxStaff,
          allowWhatsApp: tier.allowWhatsApp,
          isPopular: tier.isPopular,
          isHighlighted: tier.isHighlighted,
          description: tier.description,
          features: tier.features,
          isActive: tier.isActive,
        });
        console.log(`[Seed] Updated plan: ${tier.name} (id: ${existing.id})`);
      } else {
        const created = await SaaSPlan.create({
          name: tier.name,
          price: tier.price,
          annualPrice: tier.annualPrice,
          durationDays: tier.durationDays,
          maxSeats: tier.maxSeats,
          maxRooms: tier.maxRooms,
          maxBranches: tier.maxBranches,
          maxStaff: tier.maxStaff,
          allowWhatsApp: tier.allowWhatsApp,
          isPopular: tier.isPopular,
          isHighlighted: tier.isHighlighted,
          description: tier.description,
          features: tier.features,
          isActive: tier.isActive,
        } as any);
        console.log(`[Seed] Created plan: ${tier.name} (id: ${created.id})`);
      }
    }

    const allPlans = await SaaSPlan.findAll({
      order: [['price', 'ASC']],
    });
    console.log('\n[Seed] All Current SaaS Plans in Database:');
    console.log(
      JSON.stringify(
        allPlans.map((p) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          annualPrice: p.annualPrice,
          maxSeats: p.maxSeats,
          maxRooms: p.maxRooms,
          maxBranches: p.maxBranches,
          maxStaff: p.maxStaff,
          allowWhatsApp: p.allowWhatsApp,
          isPopular: p.isPopular,
          isHighlighted: p.isHighlighted,
          description: p.description,
          features: p.features,
          isActive: p.isActive,
        })),
        null,
        2
      )
    );
  } finally {
    await sequelize.close();
  }
}

seedSaaSPlans().catch((err) => {
  console.error('[Seed] Error seeding SaaS plans:', err);
  process.exit(1);
});
