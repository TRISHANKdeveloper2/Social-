import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AmbientGlassBackground } from "@/components/floating-social-3d";
import FloatingSocial3D from "@/components/floating-social-3d";
import AppSidebar from "./_common/app-sidebar";
import DashboardHeader from "./_common/dashboard-header";
import MobileBottomNav from "./_common/mobile-bottom-nav";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider className="ambient-canvas">
      <AmbientGlassBackground />
      <FloatingSocial3D variant="dashboard" />
      <AppSidebar />
      <SidebarInset className="min-w-0 flex flex-1 flex-col bg-transparent min-h-screen">
        <DashboardHeader />
        <main className="flex-1 min-w-0 pb-20 md:pb-4">{children}</main>
        <MobileBottomNav />
      </SidebarInset>
    </SidebarProvider>
  );
}