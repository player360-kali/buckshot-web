import { Controller, Get } from "@nestjs/common";

@Controller("status")
export class StatusController {
  constructor() {}
  @Get("/server")
  status() {
    return "ok";
  }
}
