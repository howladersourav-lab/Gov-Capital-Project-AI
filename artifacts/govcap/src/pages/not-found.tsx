import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <p className="text-6xl font-bold text-muted-foreground/30 mb-4">404</p>
      <h1 className="text-xl font-bold text-foreground mb-2">Page Not Found</h1>
      <p className="text-sm text-muted-foreground mb-6">The page you are looking for does not exist or has been moved.</p>
      <Link href="/">
        <Button className="gap-2" data-testid="button-go-home">
          <ArrowLeft className="w-4 h-4" />
          Return to Dashboard
        </Button>
      </Link>
    </div>
  );
}
