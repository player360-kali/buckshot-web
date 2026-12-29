import { IoAdapter } from "@nestjs/platform-socket.io";

export class CustomIoAdapter extends IoAdapter {
  override createIOServer(port: number, options?: any) {
    return super.createIOServer(port, {
      ...options,
      path: "/api/",
    });
  }
}
