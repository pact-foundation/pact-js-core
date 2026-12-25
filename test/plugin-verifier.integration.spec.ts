import type * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import * as grpc from '@grpc/grpc-js';
import { loadSync } from '@grpc/proto-loader';
import bodyParser from 'body-parser';
import cors from 'cors';
import express from 'express';
import verifierFactory from '../src/verifier';
import { loadRouteGuide } from './integration/grpc-utils';

const getGRPCServer = () => {
  const PROTO_PATH = `${__dirname}/integration/grpc/route_guide.proto`;

  const options = {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
  };
  const packageDefinition = loadSync(PROTO_PATH, options);
  const routeGuide = loadRouteGuide(packageDefinition);

  const server = new grpc.Server();

  server.addService(routeGuide.service, {
    // biome-ignore lint/suspicious/noExplicitAny: gRPC service handlers loaded via dynamic proto definition have no static type for their callback
    getFeature: (_: unknown, callback: any) => {
      callback(null, {
        name: 'A place',
        latitude: 200,
        longitude: 180,
      });
    },
  });

  return server;
};

// Both servers listen on a port chosen by the OS, as a fixed port may already
// be taken.
const startGRPCServer = (server: grpc.Server): Promise<number> =>
  new Promise((resolve, reject) => {
    server.bindAsync(
      '127.0.0.1:0',
      grpc.ServerCredentials.createInsecure(),
      (error, port) => (error ? reject(error) : resolve(port)),
    );
  });

const startHTTPServer = (): Promise<number> => {
  const server: express.Express = express();
  server.use(cors());
  server.use(bodyParser.json());
  server.use(
    bodyParser.urlencoded({
      extended: true,
    }),
  );

  // Dummy server to respond to state changes etc.
  server.all('/*splat', (_req: express.Request, res: express.Response) => {
    res.json({});
  });

  return new Promise((resolve, reject) => {
    // Express also calls back when it fails to listen
    const s: http.Server = server.listen(0, '127.0.0.1', (error?: Error) =>
      error ? reject(error) : resolve((s.address() as AddressInfo).port),
    );
  });
};

const getFeature = async (address: string, protoFile: string) => {
  const def = loadSync(protoFile);
  const RouteGuide = loadRouteGuide(def);

  const client = new RouteGuide(address, grpc.credentials.createInsecure());

  return new Promise<unknown>((resolve, reject) => {
    client['GetFeature'](
      {
        latitude: 180,
        longitude: 200,
      },
      (e: Error, feature: unknown) => {
        if (e) {
          reject(e);
        } else {
          resolve(feature);
        }
      },
    );
  });
};

const skipPluginTests = process.env['SKIP_PLUGIN_TESTS'] === 'true';
(skipPluginTests ? describe.skip : describe)(
  'Plugin Verifier Integration Spec',
  () => {
    describe('plugin tests', () => {
      describe('grpc interaction', () => {
        let httpPort: number;
        let grpcPort: number;

        beforeAll(async () => {
          grpcPort = await startGRPCServer(getGRPCServer());
          httpPort = await startHTTPServer();
        });

        it('should verify the gRPC interactions', async () => {
          await verifierFactory({
            providerBaseUrl: `http://127.0.0.1:${httpPort}`,
            transports: [
              {
                port: grpcPort,
                protocol: 'grpc',
              },
            ],
            logLevel: 'debug',
            pactUrls: [`${__dirname}/integration/grpc/grpc.json`],
          }).verify();

          expect('').toBe('');
        });

        it('runs the grpc client', async () => {
          const protoFile = `${__dirname}/integration/grpc/route_guide.proto`;
          const feature = await getFeature(`127.0.0.1:${grpcPort}`, protoFile);

          console.log(feature);
        });
      });
    });
  },
);
