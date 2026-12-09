import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'

function App() {
  const [namaAset, setNamaAset] = useState('')
  const [hasil, setHasil] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    setHasil(namaAset.trim())
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">
              Development Environment
            </span>
            <Badge variant="secondary">T0.6</Badge>
          </div>

          <CardTitle className="text-3xl">SIAT</CardTitle>

          <CardDescription>
            Sistem Informasi Pengelolaan dan Pemantauan
            Aset Teknologi Informasi
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <Separator />

          <h2 className="text-lg font-semibold">
            Component Smoke Test
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="nama-aset">Nama aset</Label>

              <Input
                id="nama-aset"
                placeholder="Contoh: Laptop Inventaris"
                value={namaAset}
                onChange={(event) =>
                  setNamaAset(event.target.value)
                }
                required
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={!namaAset.trim()}
            >
              Uji Komponen
            </Button>
          </form>

          <div aria-live="polite">
            {hasil && (
              <p className="rounded-lg border p-3 text-sm">
                Pengujian berhasil: {hasil}
              </p>
            )}
          </div>

          <Separator />

          <p className="text-center text-xs text-muted-foreground">
            React · Tailwind CSS v4 · shadcn/ui
          </p>
        </CardContent>
      </Card>
    </main>
  )
}

export default App