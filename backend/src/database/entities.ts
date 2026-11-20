import {
  Check,
  Entity,
  Column,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from "typeorm";
const numberTransformer = {
  to: (value: number) => value,
  from: (value: string | number | null) =>
    value === null ? null : Number(value),
};

@Entity("profiles")
export class Profile {
  @PrimaryColumn({ type: "text", nullable: false })
  id!: string;
  @Column({ type: "text", nullable: true })
  email!: string | null;
  @Column({ type: "text", nullable: true })
  name!: string | null;
  @Column({ type: "text", nullable: true })
  avatar_url!: string | null;
  @Column({ type: "boolean", default: false })
  is_seller!: boolean;
  @Column({ type: "text", nullable: true })
  store_name!: string | null;
  @Column({ type: "text", nullable: true })
  bio!: string | null;
  @Column({ type: "boolean", default: false })
  is_admin!: boolean;
  @Column({ type: "text", nullable: true })
  ban_type!: string | null; // null | 'purchase' | 'login' | 'full'
  @Column({ type: "timestamptz", nullable: true })
  banned_at!: Date | null;
  @Column({ type: "text", nullable: true })
  ban_reason!: string | null;
  @CreateDateColumn({ type: "timestamptz" })
  created_at!: Date;
  @UpdateDateColumn({ type: "timestamptz" })
  updated_at!: Date;
}

@Entity("categories")
export class Category {
  @PrimaryGeneratedColumn()
  id!: number;
  @Column({ type: "text", unique: true })
  slug!: string;
  @Column({ type: "text", nullable: false })
  name!: string;
  @Column({ type: "text", nullable: true })
  description!: string | null;
  @Column({ type: "integer", default: 0 })
  sort_order!: number;
}

@Index(["seller_id"])
@Index(["category_id"])
@Index(["status"])
// Full-text and tag indexes are installed by `installSearchSupport` because they use expressions.
@Index("products_search_idx", { synchronize: false })
@Index("products_tags_idx", { synchronize: false })
@Check("products_price_cents_check", "price_cents >= 0")
@Check("products_discount_percent_check", "discount_percent BETWEEN 0 AND 90")
@Entity("products")
export class Product {
  @PrimaryGeneratedColumn("uuid")
  id!: string;
  @Column({ type: "text", nullable: false })
  seller_id!: string;
  @Column({ type: "integer", nullable: true })
  category_id!: number | null;
  @ManyToOne(() => Profile, { onDelete: "CASCADE" })
  @JoinColumn({ name: "seller_id" })
  seller!: Profile;
  @ManyToOne(() => Category, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "category_id" })
  category!: Category | null;
  @Column({ type: "text", unique: true })
  slug!: string;
  @Column({ type: "text", nullable: false })
  title!: string;
  @Column({ type: "text", nullable: true })
  tagline!: string | null;
  @Column({ type: "text", nullable: true })
  description!: string | null;
  @Column({ type: "text", array: true, default: [] })
  features!: string[];
  @Column({ type: "text", array: true, default: [] })
  tags!: string[];
  @Column({ type: "text", nullable: true })
  target_audience!: string | null;
  @Column({ type: "text", nullable: true })
  seo_title!: string | null;
  @Column({ type: "text", nullable: true })
  seo_description!: string | null;
  @Column({ type: "integer", default: 0 })
  price_cents!: number;
  @Column({ type: "integer", default: 0 })
  discount_percent!: number;
  @Column({ type: "timestamptz", nullable: true })
  discount_ends_at!: Date | null;
  @Column({
    type: "enum",
    enum: ["draft", "published", "archived"],
    default: "draft",
  })
  status!: string;
  @Column({ type: "text", nullable: true, default: "1.0.0" })
  version!: string | null;
  @Column({ type: "text", nullable: true })
  file_key!: string | null;
  @Column({ type: "text", nullable: true })
  file_name!: string | null;
  @Column({ type: "bigint", nullable: true, transformer: numberTransformer })
  file_size!: number | null;
  @Column({ type: "text", nullable: true })
  thumbnail_key!: string | null;
  @Column({ type: "text", array: true, default: [] })
  screenshot_keys!: string[];
  @Column({ type: "integer", default: 0 })
  sales_count!: number;
  @Column({ type: "integer", default: 0 })
  view_count!: number;
  @Column({
    type: "numeric",
    precision: 3,
    scale: 2,
    default: 0,
    transformer: numberTransformer,
  })
  rating_avg!: number;
  @Column({ type: "integer", default: 0 })
  rating_count!: number;
  @CreateDateColumn({ type: "timestamptz" })
  created_at!: Date;
  @UpdateDateColumn({ type: "timestamptz" })
  updated_at!: Date;
}

@Entity("wishlist_items")
export class WishlistItem {
  @PrimaryColumn({ type: "text", nullable: false })
  user_id!: string;
  @PrimaryColumn({ type: "uuid", nullable: false })
  product_id!: string;
  @ManyToOne(() => Profile, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: Profile;
  @ManyToOne(() => Product, { onDelete: "CASCADE" })
  @JoinColumn({ name: "product_id" })
  product!: Product;
  @CreateDateColumn({ type: "timestamptz" })
  created_at!: Date;
}

@Index(["buyer_id"])
@Entity("orders")
export class Order {
  @PrimaryGeneratedColumn("uuid")
  id!: string;
  @Column({ type: "text", unique: true })
  receipt_number!: string;
  @Column({ type: "text", nullable: false })
  buyer_id!: string;
  @ManyToOne(() => Profile, { onDelete: "CASCADE" })
  @JoinColumn({ name: "buyer_id" })
  buyer!: Profile;
  @Column({
    type: "enum",
    enum: ["pending_buyer", "pending_seller", "paid", "failed", "refunded", "disputed"],
    default: "pending_buyer",
  })
  status!: string;
  @Column({ type: "integer", nullable: false })
  subtotal_cents!: number;
  @Column({ type: "integer", default: 0 })
  discount_cents!: number;
  @Column({ type: "integer", nullable: false })
  total_cents!: number;
  @Column({ type: "text", default: "demo" })
  payment_provider!: string;
  @Column({ type: "text", nullable: true })
  payment_ref!: string | null;
  @Column({ type: "text", nullable: true })
  payment_last4!: string | null;
  @Column({ type: "text", nullable: true })
  payment_proof_key!: string | null;
  @Column({ type: "timestamptz", nullable: true })
  buyer_confirmed_at!: Date | null;
  @Column({ type: "timestamptz", nullable: true })
  seller_confirmed_at!: Date | null;
  @CreateDateColumn({ type: "timestamptz" })
  created_at!: Date;
  @Column({ type: "timestamptz", nullable: true })
  paid_at!: Date | null;
}

@Index(["order_id"])
@Index(["product_id"])
@Index(["seller_id"])
@Entity("order_items")
export class OrderItem {
  @PrimaryGeneratedColumn("uuid")
  id!: string;
  @Column({ type: "uuid", nullable: false })
  order_id!: string;
  @Column({ type: "uuid", nullable: false })
  product_id!: string;
  @Column({ type: "text", nullable: false })
  seller_id!: string;
  @ManyToOne(() => Order, { onDelete: "CASCADE" })
  @JoinColumn({ name: "order_id" })
  order!: Order;
  @ManyToOne(() => Product, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "product_id" })
  product!: Product;
  @ManyToOne(() => Profile, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "seller_id" })
  seller!: Profile;
  @Column({ type: "text", nullable: false })
  title!: string;
  @Column({ type: "integer", nullable: false })
  unit_price_cents!: number;
  @Column({ type: "integer", nullable: false })
  list_price_cents!: number;
  @CreateDateColumn({ type: "timestamptz" })
  created_at!: Date;
}

@Index(["product_id"])
@Index(["product_id", "user_id"], { unique: true })
@Check("reviews_rating_check", "rating BETWEEN 1 AND 5")
@Entity("reviews")
export class Review {
  @PrimaryGeneratedColumn("uuid")
  id!: string;
  @Column({ type: "uuid", nullable: false })
  product_id!: string;
  @Column({ type: "text", nullable: false })
  user_id!: string;
  @ManyToOne(() => Profile, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: Profile;
  @ManyToOne(() => Product, { onDelete: "CASCADE" })
  @JoinColumn({ name: "product_id" })
  product!: Product;
  @Column({ type: "integer", nullable: false })
  rating!: number;
  @Column({ type: "text", nullable: true })
  title!: string | null;
  @Column({ type: "text", nullable: true })
  body!: string | null;
  @CreateDateColumn({ type: "timestamptz" })
  created_at!: Date;
}

@Entity("download_events")
export class DownloadEvent {
  @PrimaryGeneratedColumn({ type: "bigint" })
  id!: string;
  @Column({ type: "text", nullable: false })
  user_id!: string;
  @Column({ type: "uuid", nullable: false })
  product_id!: string;
  @ManyToOne(() => Profile, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: Profile;
  @ManyToOne(() => Product, { onDelete: "CASCADE" })
  @JoinColumn({ name: "product_id" })
  product!: Product;
  @CreateDateColumn({ type: "timestamptz" })
  created_at!: Date;
}

@Entity({ name: "user", schema: "neon_auth", synchronize: false })
export class NeonUser {
  @PrimaryColumn({ type: "text" }) id!: string;
  @Column({ type: "text", nullable: true }) email!: string | null;
  @Column({ type: "text", nullable: true }) name!: string | null;
  @Column({ type: "text", nullable: true }) image!: string | null;
}

@Index(["order_id"])
@Index(["reported_user_id"])
@Entity("dispute_reports")
export class DisputeReport {
  @PrimaryGeneratedColumn("uuid")
  id!: string;
  @Column({ type: "uuid", nullable: false })
  order_id!: string;
  @ManyToOne(() => Order, { onDelete: "CASCADE" })
  @JoinColumn({ name: "order_id" })
  order!: Order;
  @Column({ type: "text", nullable: false })
  type!: string; // 'buyer_timeout' | 'seller_timeout' | 'manual'
  @Column({ type: "text", nullable: false })
  reported_user_id!: string;
  @ManyToOne(() => Profile, { onDelete: "CASCADE" })
  @JoinColumn({ name: "reported_user_id" })
  reported_user!: Profile;
  @Column({ type: "text", nullable: true })
  reason!: string | null;
  @CreateDateColumn({ type: "timestamptz" })
  created_at!: Date;
  @Column({ type: "timestamptz", nullable: true })
  resolved_at!: Date | null;
  @Column({ type: "text", nullable: true })
  resolution!: string | null; // 'banned_purchase' | 'banned_login' | 'banned_full' | 'dismissed'
}

export const entities = [
  Profile,
  Category,
  Product,
  WishlistItem,
  Order,
  OrderItem,
  Review,
  DownloadEvent,
  DisputeReport,
];
