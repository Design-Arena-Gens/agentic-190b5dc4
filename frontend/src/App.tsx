import { useState, useEffect } from 'react'
import axios from 'axios'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { TrendingUp, TrendingDown, Minus, Activity } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

interface StockData {
  timestamp: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

interface TradingSignal {
  signal: string
  confidence: number
  reason: string
  price: number
  timestamp: string
}

interface MarketAnalysis {
  symbol: string
  daily_data: StockData[]
  intraday_data: StockData[]
  trading_signal: TradingSignal
  daily_trend: string
  intraday_trend: string
}

interface Symbol {
  symbol: string
  name: string
}

function App() {
  const [inputSymbol, setInputSymbol] = useState('AAPL')
  const [analysis, setAnalysis] = useState<MarketAnalysis | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [popularSymbols, setPopularSymbols] = useState<Symbol[]>([])

  useEffect(() => {
    fetchPopularSymbols()
    fetchAnalysis('AAPL')
  }, [])

  const fetchPopularSymbols = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/symbols`)
      setPopularSymbols(response.data.symbols)
    } catch (err) {
      console.error('Error fetching symbols:', err)
    }
  }

  const fetchAnalysis = async (sym: string) => {
    setLoading(true)
    setError(null)
    try {
      const response = await axios.get<MarketAnalysis>(`${API_URL}/api/analyze/${sym}`)
      setAnalysis(response.data)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch data')
    } finally {
      setLoading(false)
    }
  }

  const handleAnalyze = () => {
    if (inputSymbol.trim()) {
      fetchAnalysis(inputSymbol.toUpperCase())
    }
  }

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'bullish':
        return <TrendingUp className="w-5 h-5 text-green-500" />
      case 'bearish':
        return <TrendingDown className="w-5 h-5 text-red-500" />
      default:
        return <Minus className="w-5 h-5 text-gray-500" />
    }
  }

  const getSignalColor = (signal: string) => {
    switch (signal) {
      case 'BUY':
        return 'bg-green-500'
      case 'SELL':
        return 'bg-red-500'
      default:
        return 'bg-yellow-500'
    }
  }

  const formatChartData = (data: StockData[]) => {
    return data.map(item => ({
      time: new Date(item.timestamp).toLocaleString(),
      price: item.close,
      volume: item.volume
    }))
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 flex items-center gap-3">
            <Activity className="w-10 h-10 text-blue-400" />
            Trading Data Platform
          </h1>
          <p className="text-slate-400">Real-time market analysis with 15-minute and daily timeframes</p>
        </div>

        <div className="mb-6 flex gap-4 items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium mb-2">Stock Symbol</label>
            <Input
              type="text"
              value={inputSymbol}
              onChange={(e) => setInputSymbol(e.target.value.toUpperCase())}
              onKeyPress={(e) => e.key === 'Enter' && handleAnalyze()}
              placeholder="Enter symbol (e.g., AAPL)"
              className="bg-slate-800 border-slate-700 text-white"
            />
          </div>
          <Button 
            onClick={handleAnalyze} 
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {loading ? 'Analyzing...' : 'Analyze'}
          </Button>
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          {popularSymbols.map((sym) => (
            <Button
              key={sym.symbol}
              variant="outline"
              size="sm"
              onClick={() => {
                setInputSymbol(sym.symbol)
                fetchAnalysis(sym.symbol)
              }}
              className="bg-slate-800 border-slate-700 hover:bg-slate-700 text-white"
            >
              {sym.symbol}
            </Button>
          ))}
        </div>

        {error && (
          <Alert className="mb-6 bg-red-900 border-red-700">
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {analysis && (
          <div className="space-y-6">
            <Card className="bg-slate-800 border-slate-700">
              <CardHeader>
                <CardTitle className="text-2xl text-white flex items-center justify-between">
                  <span>{analysis.symbol}</span>
                  <Badge className={`${getSignalColor(analysis.trading_signal.signal)} text-white text-lg px-4 py-2`}>
                    {analysis.trading_signal.signal}
                  </Badge>
                </CardTitle>
                <CardDescription className="text-slate-400">
                  Current Price: ${analysis.trading_signal.price.toFixed(2)}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <div className="bg-slate-900 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      {getTrendIcon(analysis.daily_trend)}
                      <span className="font-semibold">Daily Trend</span>
                    </div>
                    <p className="text-slate-400 capitalize">{analysis.daily_trend}</p>
                  </div>
                  <div className="bg-slate-900 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      {getTrendIcon(analysis.intraday_trend)}
                      <span className="font-semibold">15-Min Trend</span>
                    </div>
                    <p className="text-slate-400 capitalize">{analysis.intraday_trend}</p>
                  </div>
                  <div className="bg-slate-900 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Activity className="w-5 h-5 text-blue-400" />
                      <span className="font-semibold">Confidence</span>
                    </div>
                    <p className="text-slate-400">{(analysis.trading_signal.confidence * 100).toFixed(0)}%</p>
                  </div>
                </div>
                <Alert className="bg-slate-900 border-slate-700">
                  <AlertTitle className="text-white">Trading Recommendation</AlertTitle>
                  <AlertDescription className="text-slate-300">
                    {analysis.trading_signal.reason}
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>

            <Card className="bg-slate-800 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white">15-Minute Intraday Chart</CardTitle>
                <CardDescription className="text-slate-400">
                  Last 100 data points
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={formatChartData(analysis.intraday_data)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis 
                      dataKey="time" 
                      stroke="#94a3b8"
                      tick={{ fontSize: 12 }}
                      interval="preserveStartEnd"
                    />
                    <YAxis 
                      stroke="#94a3b8"
                      domain={['auto', 'auto']}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155' }}
                      labelStyle={{ color: '#94a3b8' }}
                    />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="price" 
                      stroke="#3b82f6" 
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="bg-slate-800 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white">Daily Price Chart</CardTitle>
                <CardDescription className="text-slate-400">
                  Last 90 days
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={formatChartData(analysis.daily_data)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis 
                      dataKey="time" 
                      stroke="#94a3b8"
                      tick={{ fontSize: 12 }}
                      interval="preserveStartEnd"
                    />
                    <YAxis 
                      stroke="#94a3b8"
                      domain={['auto', 'auto']}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155' }}
                      labelStyle={{ color: '#94a3b8' }}
                    />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="price" 
                      stroke="#10b981" 
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}

export default App
