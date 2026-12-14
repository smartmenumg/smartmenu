import { getCurrentProfile } from "@/lib/auth/actions";
import { getEffectiveTheatreIdStrict, getTheatreNameById } from "@/lib/theatre-context";
import { getProducts } from "@/lib/menu/product-actions";
import { getCategories } from "@/lib/menu/category-actions";
import { redirect } from "next/navigation";
import { ProductsClient } from "./products-client";

export const metadata = {
  title: "Manage Products | Theatre Food Ordering",
};

export default async function ProductsPage() {
  const session = await getCurrentProfile();
  if (!session) {
    redirect("/auth/login");
  }

  const { role, permissions } = session.profile;
  const hasAccess = 
    role === "super_admin" || 
    role === "menu" ||
    (role === "admin" && permissions?.includes("menu"));

  if (!hasAccess) {
    redirect("/auth/unauthorized");
  }

  const effectiveTheatreId = await getEffectiveTheatreIdStrict();

  // Fetch products, categories, and theatre name
  const [products, categories, theatreName] = await Promise.all([
    getProducts(effectiveTheatreId),
    getCategories(effectiveTheatreId),
    getTheatreNameById(effectiveTheatreId),
  ]);

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <div>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Products</h1>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-700 border border-amber-500/30">
            {theatreName}
          </span>
        </div>
        <p className="text-slate-500 text-sm mt-1">
          Manage menu items, prices, and availability.
        </p>
      </div>
      
      <ProductsClient initialProducts={products} categories={categories} />
    </div>
  );
}
