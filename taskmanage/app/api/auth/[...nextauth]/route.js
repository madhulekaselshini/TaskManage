import { handlers } from "@/auth";
import { withJsonErrorHandling } from "@/lib/api-route";

export const GET = withJsonErrorHandling(handlers.GET);
export const POST = withJsonErrorHandling(handlers.POST);
