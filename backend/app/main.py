from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import yfinance as yf
import pandas as pd
from datetime import datetime, timedelta

app = FastAPI()

# Disable CORS. Do not remove this for full-stack development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)

class StockData(BaseModel):
    timestamp: str
    open: float
    high: float
    low: float
    close: float
    volume: int

class TradingSignal(BaseModel):
    signal: str
    confidence: float
    reason: str
    price: float
    timestamp: str

class MarketAnalysis(BaseModel):
    symbol: str
    daily_data: List[StockData]
    intraday_data: List[StockData]
    trading_signal: TradingSignal
    daily_trend: str
    intraday_trend: str

def calculate_moving_average(data: pd.DataFrame, period: int) -> pd.Series:
    return data['Close'].rolling(window=period).mean()

def calculate_rsi(data: pd.DataFrame, period: int = 14) -> pd.Series:
    delta = data['Close'].diff()
    gain = (delta.where(delta > 0, 0)).rolling(window=period).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(window=period).mean()
    rs = gain / loss
    rsi = 100 - (100 / (1 + rs))
    return rsi

def determine_trend(data: pd.DataFrame) -> str:
    if len(data) < 2:
        return "insufficient_data"
    
    ma_short = calculate_moving_average(data, min(5, len(data)))
    ma_long = calculate_moving_average(data, min(10, len(data)))
    
    if ma_short.iloc[-1] > ma_long.iloc[-1]:
        return "bullish"
    elif ma_short.iloc[-1] < ma_long.iloc[-1]:
        return "bearish"
    else:
        return "neutral"

def generate_trading_signal(daily_data: pd.DataFrame, intraday_data: pd.DataFrame) -> TradingSignal:
    daily_trend = determine_trend(daily_data)
    intraday_trend = determine_trend(intraday_data)
    
    current_price = intraday_data['Close'].iloc[-1]
    
    rsi = calculate_rsi(intraday_data)
    current_rsi = rsi.iloc[-1] if not pd.isna(rsi.iloc[-1]) else 50
    
    signal = "HOLD"
    confidence = 0.5
    reason = "Market conditions are neutral"
    
    if daily_trend == "bullish" and intraday_trend == "bullish":
        if current_rsi < 70:
            signal = "BUY"
            confidence = 0.8
            reason = "Both daily and 15-min trends are bullish, RSI not overbought"
        else:
            signal = "HOLD"
            confidence = 0.6
            reason = "Bullish trend but RSI indicates overbought conditions"
    elif daily_trend == "bearish" and intraday_trend == "bearish":
        if current_rsi > 30:
            signal = "SELL"
            confidence = 0.8
            reason = "Both daily and 15-min trends are bearish, RSI not oversold"
        else:
            signal = "HOLD"
            confidence = 0.6
            reason = "Bearish trend but RSI indicates oversold conditions"
    elif daily_trend == "bullish" and intraday_trend == "bearish":
        signal = "HOLD"
        confidence = 0.5
        reason = "Mixed signals: daily bullish but intraday bearish"
    elif daily_trend == "bearish" and intraday_trend == "bullish":
        signal = "HOLD"
        confidence = 0.5
        reason = "Mixed signals: daily bearish but intraday bullish"
    
    return TradingSignal(
        signal=signal,
        confidence=confidence,
        reason=reason,
        price=float(current_price),
        timestamp=intraday_data.index[-1].isoformat()
    )

@app.get("/healthz")
async def healthz():
    return {"status": "ok"}

@app.get("/api/analyze/{symbol}", response_model=MarketAnalysis)
async def analyze_stock(symbol: str):
    try:
        ticker = yf.Ticker(symbol)
        
        end_date = datetime.now()
        start_date_daily = end_date - timedelta(days=90)
        start_date_intraday = end_date - timedelta(days=7)
        
        daily_data = ticker.history(start=start_date_daily, end=end_date, interval="1d")
        intraday_data = ticker.history(start=start_date_intraday, end=end_date, interval="15m")
        
        if daily_data.empty or intraday_data.empty:
            raise HTTPException(status_code=404, detail=f"No data found for symbol {symbol}")
        
        daily_records = []
        for idx, row in daily_data.iterrows():
            daily_records.append(StockData(
                timestamp=idx.isoformat(),
                open=float(row['Open']),
                high=float(row['High']),
                low=float(row['Low']),
                close=float(row['Close']),
                volume=int(row['Volume'])
            ))
        
        intraday_records = []
        for idx, row in intraday_data.tail(100).iterrows():
            intraday_records.append(StockData(
                timestamp=idx.isoformat(),
                open=float(row['Open']),
                high=float(row['High']),
                low=float(row['Low']),
                close=float(row['Close']),
                volume=int(row['Volume'])
            ))
        
        trading_signal = generate_trading_signal(daily_data, intraday_data)
        daily_trend = determine_trend(daily_data)
        intraday_trend = determine_trend(intraday_data)
        
        return MarketAnalysis(
            symbol=symbol.upper(),
            daily_data=daily_records,
            intraday_data=intraday_records,
            trading_signal=trading_signal,
            daily_trend=daily_trend,
            intraday_trend=intraday_trend
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/symbols")
async def get_popular_symbols():
    return {
        "symbols": [
            {"symbol": "AAPL", "name": "Apple Inc."},
            {"symbol": "GOOGL", "name": "Alphabet Inc."},
            {"symbol": "MSFT", "name": "Microsoft Corporation"},
            {"symbol": "AMZN", "name": "Amazon.com Inc."},
            {"symbol": "TSLA", "name": "Tesla Inc."},
            {"symbol": "META", "name": "Meta Platforms Inc."},
            {"symbol": "NVDA", "name": "NVIDIA Corporation"},
            {"symbol": "SPY", "name": "S&P 500 ETF"}
        ]
    }
