import { Table, Column, Model, DataType } from 'sequelize-typescript';

@Table({ tableName: 'saas_plans', paranoid: true })
export class SaaSPlan extends Model<SaaSPlan> {
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  declare id: string;

  @Column({ type: DataType.STRING, allowNull: false })
  name: string;

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 30 })
  durationDays: number;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: false })
  price: number;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: true })
  annualPrice?: number | null;

  @Column({ type: DataType.STRING, allowNull: true })
  description: string;

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: -1 })
  maxSeats: number; // -1 means unlimited

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: -1 })
  maxRooms: number; // -1 means unlimited

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 1 })
  maxBranches: number; // -1 means unlimited

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 1 })
  maxStaff: number; // -1 means unlimited

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: false })
  allowWhatsApp: boolean;

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: false })
  isPopular: boolean;

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: false })
  isHighlighted: boolean;

  @Column({ type: DataType.JSON, allowNull: true, defaultValue: [] })
  features: string[];

  @Column({ type: DataType.BOOLEAN, defaultValue: true })
  isActive: boolean;
}
