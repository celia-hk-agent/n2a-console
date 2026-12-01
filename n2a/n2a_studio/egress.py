"""Private Docker-bridge TCP relay to the host's existing outbound proxy."""
import argparse
import asyncio

async def serve(host,port,target,target_port):
    slots=asyncio.Semaphore(64)
    async def client(reader,writer):
        upstream=None
        async def copy(source,destination):
            while data:=await asyncio.wait_for(source.read(65536),180):
                destination.write(data);await destination.drain()
        try:
            async with slots:
                remote,upstream=await asyncio.wait_for(asyncio.open_connection(target,target_port),10)
                tasks=[asyncio.create_task(copy(reader,upstream)),asyncio.create_task(copy(remote,writer))]
                try:await asyncio.wait(tasks,return_when=asyncio.FIRST_COMPLETED)
                finally:
                    for task in tasks:task.cancel()
                    await asyncio.gather(*tasks,return_exceptions=True)
        except (OSError,TimeoutError):pass
        finally:
            if upstream:upstream.close()
            writer.close()
    server=await asyncio.start_server(client,host,port)
    async with server:await server.serve_forever()

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--host',required=True);p.add_argument('--port',type=int,default=17997)
    p.add_argument('--target',default='127.0.0.1');p.add_argument('--target-port',type=int,default=7897)
    a=p.parse_args();asyncio.run(serve(a.host,a.port,a.target,a.target_port))
