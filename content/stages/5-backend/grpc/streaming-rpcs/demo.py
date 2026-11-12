"""Run beside the telemetry_pb2 modules generated from the lesson's schema."""

import asyncio
from collections.abc import AsyncIterator

import grpc

import telemetry_pb2 as pb
import telemetry_pb2_grpc as rpc


class Telemetry(rpc.TelemetryServicer):
    async def Get(self, request: pb.Query, context: grpc.aio.ServicerContext) -> pb.Sample:
        return pb.Sample(value=10)

    async def Watch(
        self, request: pb.Query, context: grpc.aio.ServicerContext
    ) -> AsyncIterator[pb.Sample]:
        for value in range(1, request.count + 1):
            yield pb.Sample(value=value)

    async def Upload(
        self, requests: AsyncIterator[pb.Sample], context: grpc.aio.ServicerContext
    ) -> pb.Summary:
        count = total = 0
        async for sample in requests:
            count += 1
            total += sample.value
        return pb.Summary(count=count, total=total, final=True)

    async def RunningTotals(
        self, requests: AsyncIterator[pb.Sample], context: grpc.aio.ServicerContext
    ) -> AsyncIterator[pb.Summary]:
        count = total = 0
        async for sample in requests:
            count += 1
            total += sample.value
            yield pb.Summary(count=count, total=total)
        # This application sends a final summary after the client half-closes.
        yield pb.Summary(count=count, total=total, final=True)


async def samples() -> AsyncIterator[pb.Sample]:
    for value in (2, 3, 5):
        yield pb.Sample(value=value)


async def run_client(target: str) -> None:
    async with grpc.aio.insecure_channel(target) as channel:
        stub = rpc.TelemetryStub(channel)

        reply = await stub.Get(pb.Query(), timeout=5)
        print("unary:", reply.value)

        async for sample in stub.Watch(pb.Query(count=3), timeout=5):
            print("server:", sample.value)

        summary = await stub.Upload(samples(), timeout=5)
        print("client:", summary.count, summary.total, summary.final)

        call = stub.RunningTotals(timeout=5)

        async def send() -> None:
            async for sample in samples():
                await call.write(sample)
            await call.done_writing()

        async def receive() -> None:
            while True:
                reply = await call.read()
                if reply is grpc.aio.EOF:
                    break
                print("bidi:", reply.count, reply.total, reply.final)

        try:
            # One writer and one reader can progress independently.
            async with asyncio.TaskGroup() as group:
                group.create_task(send())
                group.create_task(receive())
        finally:
            if not call.done():
                call.cancel()


async def main() -> None:
    server = grpc.aio.server()
    rpc.add_TelemetryServicer_to_server(Telemetry(), server)
    port = server.add_insecure_port("127.0.0.1:0")
    if port == 0:
        raise RuntimeError("Could not bind a loopback port")
    await server.start()
    try:
        await run_client(f"127.0.0.1:{port}")
    finally:
        await server.stop(grace=0)


if __name__ == "__main__":
    asyncio.run(main())
