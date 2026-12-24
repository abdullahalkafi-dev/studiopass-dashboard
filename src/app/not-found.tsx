import DashboardNotFound from "./(dashboard)/not-found";

// Addresses that match no route at all render outside the dashboard layout
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center">
      <DashboardNotFound />
    </main>
  );
}
