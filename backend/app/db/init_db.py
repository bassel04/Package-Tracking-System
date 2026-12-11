import asyncio
from app.database import init_db, engine

async def main():
    await init_db()
    await engine.dispose()

if __name__ == '__main__':
    asyncio.run(main())
