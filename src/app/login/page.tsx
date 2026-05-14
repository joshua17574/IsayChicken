import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AlertTriangle, Drumstick } from "lucide-react";

import { LoginForm } from "@/components/login-form";
import { getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = { title: "Sign in · Isay Fried Chicken POS" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");
  if (!(await isDbConfigured())) return <DbNotConfigured />;
  return <LoginForm />;
}

function DbNotConfigured() {
  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-brand-50 via-white to-brand-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-200">
            <Drumstick className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-brand-800">
            Isay Fried Chicken
          </h1>
          <p className="text-sm text-muted-foreground">Point of Sale System</p>
        </div>
        <Card className="border-amber-200 bg-amber-50">
          <CardHeader className="flex flex-row items-start gap-3 space-y-0">
            <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
            <CardTitle className="text-amber-900">
              Database not configured
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-amber-900 space-y-3">
            <p>
              Sign-in is disabled because{" "}
              <code className="font-mono">MONGODB_URI</code> is not set.
            </p>
            <p>To enable sign-in:</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Add <code className="font-mono">MONGODB_URI</code> to{" "}
                <code className="font-mono">.env.local</code> (see{" "}
                <code className="font-mono">.env.example</code>).
              </li>
              <li>
                Run <code className="font-mono">npm run seed</code> to create
                the demo users.
              </li>
              <li>
                Restart the dev server and sign in with{" "}
                <code className="font-mono">admin@isaychicken.com</code> /{" "}
                <code className="font-mono">admin123</code>.
              </li>
            </ol>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
