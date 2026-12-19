<?php

namespace Tests\Feature;

use App\Models\Gateway;
use App\Models\Node;
use App\Models\Telemetry;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TelemetrySessionTest extends TestCase
{
    use RefreshDatabase;

    private const PACKET = [
        'gateway_id' => 'GW001',
        'node_id' => 'node01',
        'timestamp' => '2026-12-19T10:33:00+07:00',
        'seq' => 1,
        'battery' => 3.70,
        'metrics' => ['temperature' => 29.50, 'humidity' => 75.20],
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Gateway::create(['gateway_id' => 'GW001', 'name' => 'Gateway', 'api_token' => hash('sha256', 'test-token')]);
        Node::create(['gateway_id' => 'GW001', 'node_id' => 'node01', 'name' => 'Node']);
        $this->withToken('test-token');
    }

    public function test_session_metadata_is_optional_and_not_a_sensor_reading(): void
    {
        $this->postJson('/api/v1/telemetry', self::PACKET)->assertOk();
        $this->assertDatabaseHas('telemetry', ['boot_id' => null, 'interval' => null]);
        $packet = self::PACKET + ['boot_id' => 12, 'interval' => 30];
        $packet['metrics']['boot_id'] = 13;
        $packet['metrics']['interval'] = 60;
        $this->postJson('/api/v1/telemetry', $packet)->assertOk();
        $this->assertDatabaseHas('telemetry', ['boot_id' => 12, 'seq' => 1, 'interval' => 30]);
        $this->assertDatabaseCount('telemetry_readings', 4);
        $this->postJson('/api/v1/telemetry', self::PACKET + ['boot_id' => 0, 'interval' => 4294967296])
            ->assertStatus(400)->assertJsonValidationErrors(['boot_id', 'interval']);
        $this->assertDatabaseCount('telemetry', 2);
    }

    public function test_pdr_filter_and_export_respect_boot_sessions(): void
    {
        // Boot 1 has late and duplicate packets. Boot 2 starts above the previous seq.
        foreach ([[1, 1], [1, 4], [1, 2], [1, 2], [2, 7], [2, 8], [null, 1], [null, 2], [null, 1]] as [$boot, $seq]) {
            Telemetry::create(['boot_id' => $boot, 'seq' => $seq, 'interval' => 30] + self::PACKET);
        }

        $this->actingAs(new User(['name' => 'Test', 'email' => 'test@example.org']));
        $this->getJson('/telemetry')->assertOk()->assertJsonPath('pdr.text', '88.9% (8/9)');
        $this->getJson('/telemetry?boot_id=1')->assertOk()->assertJsonPath('total', 4)
            ->assertJsonPath('pdr.text', '75.0% (3/4)')->assertJsonPath('rows.0.interval', 30)
            ->assertJsonPath('rows.0.boot_id', 1);
        $this->get('/telemetry?boot_id=1')->assertOk()->assertSee('Boot ID')->assertSee('Interval (s)');
        $this->get('/')->assertOk()->assertSee('Boot ID')->assertSee('Interval (s)');
        $this->getJson('/dashboard/widgets/telemetry')->assertOk()->assertJsonStructure(['rows' => [['boot_id', 'interval']]]);

        foreach ([3, 4] as $id) {
            $this->postJson('/api/v1/telemetry', self::PACKET + ['boot_id' => $id, 'interval' => 60])->assertOk();
        }
        $csv = $this->get('/telemetry/export?boot_id=3')->assertOk()->streamedContent();
        $lines = explode("\n", trim($csv));
        $this->assertCount(3, $lines);
        $this->assertStringEndsWith('boot_id,seq,interval', $lines[0]);
        $this->assertStringEndsWith('3,1,60', $lines[1]);
    }
}
