import * as $protobuf from "protobufjs";
import Long = require("long");

/** Namespace PB. */
export namespace PB {

    /**
     * Properties of a FromSmartKnob.
     * @deprecated Use PB.FromSmartKnob.$Properties instead.
     */
    interface IFromSmartKnob extends PB.FromSmartKnob.$Properties {
    }

    /** Represents a FromSmartKnob. */
    class FromSmartKnob {

        /**
         * Constructs a new FromSmartKnob.
         * @param [properties] Properties to set
         */
        constructor(properties?: PB.FromSmartKnob.$Properties);

        /** Unknown fields preserved while decoding when enabled */
        $unknowns?: Uint8Array[];

        /** FromSmartKnob protocolVersion. */
        protocolVersion: number;

        /** FromSmartKnob ack. */
        ack?: (PB.Ack.$Properties|null);

        /** FromSmartKnob log. */
        log?: (PB.Log.$Properties|null);

        /** FromSmartKnob smartknobState. */
        smartknobState?: (PB.SmartKnobState.$Properties|null);

        /** FromSmartKnob payload. */
        payload?: ("ack"|"log"|"smartknobState");

        /**
         * Encodes the specified FromSmartKnob message. Does not implicitly {@link PB.FromSmartKnob.verify|verify} messages.
         * @param message FromSmartKnob message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        static encode(message: PB.FromSmartKnob.$Properties, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a FromSmartKnob message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns {PB.FromSmartKnob & PB.FromSmartKnob.$Shape} FromSmartKnob
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): PB.FromSmartKnob & PB.FromSmartKnob.$Shape;

        /**
         * Creates a FromSmartKnob message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns FromSmartKnob
         */
        static fromObject(object: { [k: string]: any }): PB.FromSmartKnob;

        /**
         * Creates a plain object from a FromSmartKnob message. Also converts values to other types if specified.
         * @param message FromSmartKnob
         * @param [options] Conversion options
         * @returns Plain object
         */
        static toObject(message: PB.FromSmartKnob, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this FromSmartKnob to JSON.
         * @returns JSON object
         */
        toJSON(): { [k: string]: any };
    }

    namespace FromSmartKnob {

        /** Properties of a FromSmartKnob. */
        interface $Properties {

            /** FromSmartKnob protocolVersion */
            protocolVersion?: (number|null);

            /** FromSmartKnob ack */
            ack?: (PB.Ack.$Properties|null);

            /** FromSmartKnob log */
            log?: (PB.Log.$Properties|null);

            /** FromSmartKnob smartknobState */
            smartknobState?: (PB.SmartKnobState.$Properties|null);

            /** FromSmartKnob payload */
            payload?: ("ack"|"log"|"smartknobState");

            /** Unknown fields preserved while decoding when enabled */
            $unknowns?: Uint8Array[];
        }

        /** Narrowed shape of a FromSmartKnob. */
        type $Shape = {
          protocolVersion?: number|null;
          ack?: PB.Ack.$Shape|null;
          log?: PB.Log.$Shape|null;
          smartknobState?: PB.SmartKnobState.$Shape|null;
          $unknowns?: Uint8Array[];
        } & (
          ({ payload?: undefined; ack?: null; log?: null; smartknobState?: null }|{ payload?: "ack"; ack: PB.Ack.$Shape; log?: null; smartknobState?: null }|{ payload?: "log"; ack?: null; log: PB.Log.$Shape; smartknobState?: null }|{ payload?: "smartknobState"; ack?: null; log?: null; smartknobState: PB.SmartKnobState.$Shape })
        );
    }

    /**
     * Properties of a ToSmartknob.
     * @deprecated Use PB.ToSmartknob.$Properties instead.
     */
    interface IToSmartknob extends PB.ToSmartknob.$Properties {
    }

    /** Represents a ToSmartknob. */
    class ToSmartknob {

        /**
         * Constructs a new ToSmartknob.
         * @param [properties] Properties to set
         */
        constructor(properties?: PB.ToSmartknob.$Properties);

        /** Unknown fields preserved while decoding when enabled */
        $unknowns?: Uint8Array[];

        /** ToSmartknob protocolVersion. */
        protocolVersion: number;

        /** ToSmartknob nonce. */
        nonce: number;

        /** ToSmartknob requestState. */
        requestState?: (PB.RequestState.$Properties|null);

        /** ToSmartknob smartknobConfig. */
        smartknobConfig?: (PB.SmartKnobConfig.$Properties|null);

        /** ToSmartknob payload. */
        payload?: ("requestState"|"smartknobConfig");

        /**
         * Encodes the specified ToSmartknob message. Does not implicitly {@link PB.ToSmartknob.verify|verify} messages.
         * @param message ToSmartknob message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        static encode(message: PB.ToSmartknob.$Properties, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a ToSmartknob message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns {PB.ToSmartknob & PB.ToSmartknob.$Shape} ToSmartknob
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): PB.ToSmartknob & PB.ToSmartknob.$Shape;

        /**
         * Creates a ToSmartknob message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns ToSmartknob
         */
        static fromObject(object: { [k: string]: any }): PB.ToSmartknob;

        /**
         * Creates a plain object from a ToSmartknob message. Also converts values to other types if specified.
         * @param message ToSmartknob
         * @param [options] Conversion options
         * @returns Plain object
         */
        static toObject(message: PB.ToSmartknob, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this ToSmartknob to JSON.
         * @returns JSON object
         */
        toJSON(): { [k: string]: any };
    }

    namespace ToSmartknob {

        /** Properties of a ToSmartknob. */
        interface $Properties {

            /** ToSmartknob protocolVersion */
            protocolVersion?: (number|null);

            /** ToSmartknob nonce */
            nonce?: (number|null);

            /** ToSmartknob requestState */
            requestState?: (PB.RequestState.$Properties|null);

            /** ToSmartknob smartknobConfig */
            smartknobConfig?: (PB.SmartKnobConfig.$Properties|null);

            /** ToSmartknob payload */
            payload?: ("requestState"|"smartknobConfig");

            /** Unknown fields preserved while decoding when enabled */
            $unknowns?: Uint8Array[];
        }

        /** Narrowed shape of a ToSmartknob. */
        type $Shape = {
          protocolVersion?: number|null;
          nonce?: number|null;
          requestState?: PB.RequestState.$Shape|null;
          smartknobConfig?: PB.SmartKnobConfig.$Shape|null;
          $unknowns?: Uint8Array[];
        } & (
          ({ payload?: undefined; requestState?: null; smartknobConfig?: null }|{ payload?: "requestState"; requestState: PB.RequestState.$Shape; smartknobConfig?: null }|{ payload?: "smartknobConfig"; requestState?: null; smartknobConfig: PB.SmartKnobConfig.$Shape })
        );
    }

    /**
     * Properties of an Ack.
     * @deprecated Use PB.Ack.$Properties instead.
     */
    interface IAck extends PB.Ack.$Properties {
    }

    /** Lets the host know that a ToSmartknob message was received and should not be retried. */
    class Ack {

        /**
         * Constructs a new Ack.
         * @param [properties] Properties to set
         */
        constructor(properties?: PB.Ack.$Properties);

        /** Unknown fields preserved while decoding when enabled */
        $unknowns?: Uint8Array[];

        /** Ack nonce. */
        nonce: number;

        /**
         * Encodes the specified Ack message. Does not implicitly {@link PB.Ack.verify|verify} messages.
         * @param message Ack message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        static encode(message: PB.Ack.$Properties, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes an Ack message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns {PB.Ack & PB.Ack.$Shape} Ack
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): PB.Ack & PB.Ack.$Shape;

        /**
         * Creates an Ack message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns Ack
         */
        static fromObject(object: { [k: string]: any }): PB.Ack;

        /**
         * Creates a plain object from an Ack message. Also converts values to other types if specified.
         * @param message Ack
         * @param [options] Conversion options
         * @returns Plain object
         */
        static toObject(message: PB.Ack, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this Ack to JSON.
         * @returns JSON object
         */
        toJSON(): { [k: string]: any };
    }

    namespace Ack {

        /** Properties of an Ack. */
        interface $Properties {

            /** Ack nonce */
            nonce?: (number|null);

            /** Unknown fields preserved while decoding when enabled */
            $unknowns?: Uint8Array[];
        }

        /** Shape of an Ack. */
        type $Shape = PB.Ack.$Properties;
    }

    /**
     * Properties of a Log.
     * @deprecated Use PB.Log.$Properties instead.
     */
    interface ILog extends PB.Log.$Properties {
    }

    /** Represents a Log. */
    class Log {

        /**
         * Constructs a new Log.
         * @param [properties] Properties to set
         */
        constructor(properties?: PB.Log.$Properties);

        /** Unknown fields preserved while decoding when enabled */
        $unknowns?: Uint8Array[];

        /** Log msg. */
        msg: string;

        /**
         * Encodes the specified Log message. Does not implicitly {@link PB.Log.verify|verify} messages.
         * @param message Log message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        static encode(message: PB.Log.$Properties, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a Log message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns {PB.Log & PB.Log.$Shape} Log
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): PB.Log & PB.Log.$Shape;

        /**
         * Creates a Log message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns Log
         */
        static fromObject(object: { [k: string]: any }): PB.Log;

        /**
         * Creates a plain object from a Log message. Also converts values to other types if specified.
         * @param message Log
         * @param [options] Conversion options
         * @returns Plain object
         */
        static toObject(message: PB.Log, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this Log to JSON.
         * @returns JSON object
         */
        toJSON(): { [k: string]: any };
    }

    namespace Log {

        /** Properties of a Log. */
        interface $Properties {

            /** Log msg */
            msg?: (string|null);

            /** Unknown fields preserved while decoding when enabled */
            $unknowns?: Uint8Array[];
        }

        /** Shape of a Log. */
        type $Shape = PB.Log.$Properties;
    }

    /**
     * Properties of a SmartKnobState.
     * @deprecated Use PB.SmartKnobState.$Properties instead.
     */
    interface ISmartKnobState extends PB.SmartKnobState.$Properties {
    }

    /** Represents a SmartKnobState. */
    class SmartKnobState {

        /**
         * Constructs a new SmartKnobState.
         * @param [properties] Properties to set
         */
        constructor(properties?: PB.SmartKnobState.$Properties);

        /** Unknown fields preserved while decoding when enabled */
        $unknowns?: Uint8Array[];

        /** Current integer position of the knob. (Detent resolution is at integer positions) */
        currentPosition: number;

        /**
         * Current fractional position. Typically will only range from (-snap_point, snap_point)
         * since further rotation will result in the integer position changing, but may exceed
         * those values if snap_point_bias is non-zero, or if the knob is at a bound. When the
         * knob is at a bound, this value can grow endlessly as the knob is rotated further past
         * the bound.
         *
         * When visualizing sub_position_unit, you will likely want to apply a rubber-band easing
         * function past the bounds; a sublinear relationship will help suggest that a bound has
         * been reached.
         */
        subPositionUnit: number;

        /**
         * Current SmartKnobConfig in effect at the time of this State snapshot.
         *
         * Beware that this config contains position and sub_position_unit values, not to be
         * confused with the top level current_position and sub_position_unit values in this State
         * message. The position values in the embedded config message will almost never be useful
         * to you; you probably want to be reading the top level values from the State message.
         */
        config?: (PB.SmartKnobConfig.$Properties|null);

        /**
         * Value that changes each time the knob is pressed. Does not change when a press is released.
         *
         * Why this press state a "nonce" rather than a simple boolean representing the current
         * "pressed" state? It makes the protocol more robust to dropped/lost State messages; if
         * the knob was pressed/released quickly and State messages happened to be dropped during
         * that time, the press would be completely lost. Using a nonce allows the host to recognize
         * that a press has taken place at some point even if the State was lost during the press
         * itself. Is this overkill? Probably, let's revisit in future protocol versions.
         */
        pressNonce: number;

        /**
         * Encodes the specified SmartKnobState message. Does not implicitly {@link PB.SmartKnobState.verify|verify} messages.
         * @param message SmartKnobState message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        static encode(message: PB.SmartKnobState.$Properties, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a SmartKnobState message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns {PB.SmartKnobState & PB.SmartKnobState.$Shape} SmartKnobState
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): PB.SmartKnobState & PB.SmartKnobState.$Shape;

        /**
         * Creates a SmartKnobState message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns SmartKnobState
         */
        static fromObject(object: { [k: string]: any }): PB.SmartKnobState;

        /**
         * Creates a plain object from a SmartKnobState message. Also converts values to other types if specified.
         * @param message SmartKnobState
         * @param [options] Conversion options
         * @returns Plain object
         */
        static toObject(message: PB.SmartKnobState, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this SmartKnobState to JSON.
         * @returns JSON object
         */
        toJSON(): { [k: string]: any };
    }

    namespace SmartKnobState {

        /** Properties of a SmartKnobState. */
        interface $Properties {

            /** Current integer position of the knob. (Detent resolution is at integer positions) */
            currentPosition?: (number|null);

            /**
             * Current fractional position. Typically will only range from (-snap_point, snap_point)
             * since further rotation will result in the integer position changing, but may exceed
             * those values if snap_point_bias is non-zero, or if the knob is at a bound. When the
             * knob is at a bound, this value can grow endlessly as the knob is rotated further past
             * the bound.
             *
             * When visualizing sub_position_unit, you will likely want to apply a rubber-band easing
             * function past the bounds; a sublinear relationship will help suggest that a bound has
             * been reached.
             */
            subPositionUnit?: (number|null);

            /**
             * Current SmartKnobConfig in effect at the time of this State snapshot.
             *
             * Beware that this config contains position and sub_position_unit values, not to be
             * confused with the top level current_position and sub_position_unit values in this State
             * message. The position values in the embedded config message will almost never be useful
             * to you; you probably want to be reading the top level values from the State message.
             */
            config?: (PB.SmartKnobConfig.$Properties|null);

            /**
             * Value that changes each time the knob is pressed. Does not change when a press is released.
             *
             * Why this press state a "nonce" rather than a simple boolean representing the current
             * "pressed" state? It makes the protocol more robust to dropped/lost State messages; if
             * the knob was pressed/released quickly and State messages happened to be dropped during
             * that time, the press would be completely lost. Using a nonce allows the host to recognize
             * that a press has taken place at some point even if the State was lost during the press
             * itself. Is this overkill? Probably, let's revisit in future protocol versions.
             */
            pressNonce?: (number|null);

            /** Unknown fields preserved while decoding when enabled */
            $unknowns?: Uint8Array[];
        }

        /** Shape of a SmartKnobState. */
        type $Shape = PB.SmartKnobState.$Properties;
    }

    /**
     * Properties of a SmartKnobConfig.
     * @deprecated Use PB.SmartKnobConfig.$Properties instead.
     */
    interface ISmartKnobConfig extends PB.SmartKnobConfig.$Properties {
    }

    /** Represents a SmartKnobConfig. */
    class SmartKnobConfig {

        /**
         * Constructs a new SmartKnobConfig.
         * @param [properties] Properties to set
         */
        constructor(properties?: PB.SmartKnobConfig.$Properties);

        /** Unknown fields preserved while decoding when enabled */
        $unknowns?: Uint8Array[];

        /**
         * Set the integer position.
         *
         * Note: in order to make SmartKnobConfig apply idempotently, the current position
         * will only be set to this value when it changes compared to a previous config (and
         * NOT compared to the current state!). So by default, if you send a config position
         * of 5 and the current position is 3, the position may remain at 3 if the config
         * change to 5 was previously handled. If you need to force a position update, see
         * position_nonce.
         */
        position: number;

        /**
         * Set the fractional position. Typical range: (-snap_point, snap_point).
         *
         * Actual range is technically unbounded, but in practice this value will be compared
         * against snap_point on the next control loop, so any value beyond the snap_point will
         * generally result in an integer position change (unless position is already at a
         * limit).
         *
         * Note: idempotency implications noted in the documentation for `position` apply here
         * as well
         */
        subPositionUnit: number;

        /**
         * Position is normally only applied when it changes, but sometimes it's desirable
         * to reset the position to the same value, so a nonce change can be used to force
         * the position values to be applied as well.
         *
         * NOTE: Must be < 256
         */
        positionNonce: number;

        /** Minimum position allowed. */
        minPosition: number;

        /**
         * Maximum position allowed.
         *
         * If this is the same as min_position, there will only be one allowed position.
         *
         * If this is less than min_position, bounds will be disabled.
         */
        maxPosition: number;

        /** The angular "width" of each position/detent, in radians. */
        positionWidthRadians: number;

        /**
         * Strength of detents to apply. Typical range: [0, 1].
         *
         * A value of 0 disables detents.
         *
         * Values greater than 1 are not recommended and may lead to unstable behavior.
         */
        detentStrengthUnit: number;

        /**
         * Strength of endstop torque to apply at min/max bounds. Typical range: [0, 1].
         *
         * A value of 0 disables endstop torque, but does not make position unbounded, meaning
         * the knob will not try to return to the valid region. For unbounded rotation, use
         * min_position and max_position.
         *
         * Values greater than 1 are not recommended and may lead to unstable behavior.
         */
        endstopStrengthUnit: number;

        /**
         * Fractional (sub-position) threshold where the position will increment/decrement.
         * Typical range: (0.5, 1.5).
         *
         * This defines how hysteresis is applied to positions, which is why values >
         */
        snapPoint: number;

        /**
         * Arbitrary 50-byte string representing this "config". This can be used to identify major
         * config/mode changes. The value will be echoed back to the host via a future State's
         * embedded config field so the host can use this value to determine the mode that was
         * in effect at the time of the State snapshot instead of having to infer it from the
         * other config fields.
         */
        text: string;

        /**
         * For a "magnetic" detent mode - where not all positions should have detents - this
         * specifies which positions (up to 5) have detents enabled. The knob will feel like it
         * is "magnetically" attracted to those positions, and will rotate smoothy past all
         * other positions.
         *
         * If you want to have more than 5 magnetic detent positions, you will need to dynamically
         * update this list as the knob is rotated. A recommended approach is to always send the
         * _nearest_ 5 detent positions, and send a new Config message whenever the list of
         * positions nearest the current position (as reported via State messages) changes.
         *
         * This approach enables effectively unbounded detent positions while keeping Config
         * bounded in size, and is resilient against tightly-packed detents with fast rotation
         * since multiple detent positions can be sent in advance; a full round-trip Config-State
         * isn't needed between each detent in order to keep up.
         */
        detentPositions: number[];

        /**
         * Advanced feature for shifting the defined snap_point away from the center (position 0)
         * for implementing asymmetric detents. Typical value: 0 (symmetric detent force).
         *
         * This can be used to create detents that will hold the position when carefully released,
         * but can be easily disturbed to return "home" towards position 0.
         */
        snapPointBias: number;

        /**
         * Hue (0-255) for all 8 ring LEDs, if supported. Note: this will likely be replaced
         * with more configurability in a future protocol version.
         */
        ledHue: number;

        /**
         * Encodes the specified SmartKnobConfig message. Does not implicitly {@link PB.SmartKnobConfig.verify|verify} messages.
         * @param message SmartKnobConfig message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        static encode(message: PB.SmartKnobConfig.$Properties, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a SmartKnobConfig message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns {PB.SmartKnobConfig & PB.SmartKnobConfig.$Shape} SmartKnobConfig
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): PB.SmartKnobConfig & PB.SmartKnobConfig.$Shape;

        /**
         * Creates a SmartKnobConfig message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns SmartKnobConfig
         */
        static fromObject(object: { [k: string]: any }): PB.SmartKnobConfig;

        /**
         * Creates a plain object from a SmartKnobConfig message. Also converts values to other types if specified.
         * @param message SmartKnobConfig
         * @param [options] Conversion options
         * @returns Plain object
         */
        static toObject(message: PB.SmartKnobConfig, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this SmartKnobConfig to JSON.
         * @returns JSON object
         */
        toJSON(): { [k: string]: any };
    }

    namespace SmartKnobConfig {

        /** Properties of a SmartKnobConfig. */
        interface $Properties {

            /**
             * Set the integer position.
             *
             * Note: in order to make SmartKnobConfig apply idempotently, the current position
             * will only be set to this value when it changes compared to a previous config (and
             * NOT compared to the current state!). So by default, if you send a config position
             * of 5 and the current position is 3, the position may remain at 3 if the config
             * change to 5 was previously handled. If you need to force a position update, see
             * position_nonce.
             */
            position?: (number|null);

            /**
             * Set the fractional position. Typical range: (-snap_point, snap_point).
             *
             * Actual range is technically unbounded, but in practice this value will be compared
             * against snap_point on the next control loop, so any value beyond the snap_point will
             * generally result in an integer position change (unless position is already at a
             * limit).
             *
             * Note: idempotency implications noted in the documentation for `position` apply here
             * as well
             */
            subPositionUnit?: (number|null);

            /**
             * Position is normally only applied when it changes, but sometimes it's desirable
             * to reset the position to the same value, so a nonce change can be used to force
             * the position values to be applied as well.
             *
             * NOTE: Must be < 256
             */
            positionNonce?: (number|null);

            /** Minimum position allowed. */
            minPosition?: (number|null);

            /**
             * Maximum position allowed.
             *
             * If this is the same as min_position, there will only be one allowed position.
             *
             * If this is less than min_position, bounds will be disabled.
             */
            maxPosition?: (number|null);

            /** The angular "width" of each position/detent, in radians. */
            positionWidthRadians?: (number|null);

            /**
             * Strength of detents to apply. Typical range: [0, 1].
             *
             * A value of 0 disables detents.
             *
             * Values greater than 1 are not recommended and may lead to unstable behavior.
             */
            detentStrengthUnit?: (number|null);

            /**
             * Strength of endstop torque to apply at min/max bounds. Typical range: [0, 1].
             *
             * A value of 0 disables endstop torque, but does not make position unbounded, meaning
             * the knob will not try to return to the valid region. For unbounded rotation, use
             * min_position and max_position.
             *
             * Values greater than 1 are not recommended and may lead to unstable behavior.
             */
            endstopStrengthUnit?: (number|null);

            /**
             * Fractional (sub-position) threshold where the position will increment/decrement.
             * Typical range: (0.5, 1.5).
             *
             * This defines how hysteresis is applied to positions, which is why values >
             */
            snapPoint?: (number|null);

            /**
             * Arbitrary 50-byte string representing this "config". This can be used to identify major
             * config/mode changes. The value will be echoed back to the host via a future State's
             * embedded config field so the host can use this value to determine the mode that was
             * in effect at the time of the State snapshot instead of having to infer it from the
             * other config fields.
             */
            text?: (string|null);

            /**
             * For a "magnetic" detent mode - where not all positions should have detents - this
             * specifies which positions (up to 5) have detents enabled. The knob will feel like it
             * is "magnetically" attracted to those positions, and will rotate smoothy past all
             * other positions.
             *
             * If you want to have more than 5 magnetic detent positions, you will need to dynamically
             * update this list as the knob is rotated. A recommended approach is to always send the
             * _nearest_ 5 detent positions, and send a new Config message whenever the list of
             * positions nearest the current position (as reported via State messages) changes.
             *
             * This approach enables effectively unbounded detent positions while keeping Config
             * bounded in size, and is resilient against tightly-packed detents with fast rotation
             * since multiple detent positions can be sent in advance; a full round-trip Config-State
             * isn't needed between each detent in order to keep up.
             */
            detentPositions?: (number[]|null);

            /**
             * Advanced feature for shifting the defined snap_point away from the center (position 0)
             * for implementing asymmetric detents. Typical value: 0 (symmetric detent force).
             *
             * This can be used to create detents that will hold the position when carefully released,
             * but can be easily disturbed to return "home" towards position 0.
             */
            snapPointBias?: (number|null);

            /**
             * Hue (0-255) for all 8 ring LEDs, if supported. Note: this will likely be replaced
             * with more configurability in a future protocol version.
             */
            ledHue?: (number|null);

            /** Unknown fields preserved while decoding when enabled */
            $unknowns?: Uint8Array[];
        }

        /** Shape of a SmartKnobConfig. */
        type $Shape = PB.SmartKnobConfig.$Properties;
    }

    /**
     * Properties of a RequestState.
     * @deprecated Use PB.RequestState.$Properties instead.
     */
    interface IRequestState extends PB.RequestState.$Properties {
    }

    /** Represents a RequestState. */
    class RequestState {

        /**
         * Constructs a new RequestState.
         * @param [properties] Properties to set
         */
        constructor(properties?: PB.RequestState.$Properties);

        /** Unknown fields preserved while decoding when enabled */
        $unknowns?: Uint8Array[];

        /**
         * Encodes the specified RequestState message. Does not implicitly {@link PB.RequestState.verify|verify} messages.
         * @param message RequestState message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        static encode(message: PB.RequestState.$Properties, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a RequestState message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns {PB.RequestState & PB.RequestState.$Shape} RequestState
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): PB.RequestState & PB.RequestState.$Shape;

        /**
         * Creates a RequestState message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns RequestState
         */
        static fromObject(object: { [k: string]: any }): PB.RequestState;

        /**
         * Creates a plain object from a RequestState message. Also converts values to other types if specified.
         * @param message RequestState
         * @param [options] Conversion options
         * @returns Plain object
         */
        static toObject(message: PB.RequestState, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this RequestState to JSON.
         * @returns JSON object
         */
        toJSON(): { [k: string]: any };
    }

    namespace RequestState {

        /** Properties of a RequestState. */
        interface $Properties {

            /** Unknown fields preserved while decoding when enabled */
            $unknowns?: Uint8Array[];
        }

        /** Shape of a RequestState. */
        type $Shape = PB.RequestState.$Properties;
    }

    /**
     * Properties of a PersistentConfiguration.
     * @deprecated Use PB.PersistentConfiguration.$Properties instead.
     */
    interface IPersistentConfiguration extends PB.PersistentConfiguration.$Properties {
    }

    /** Represents a PersistentConfiguration. */
    class PersistentConfiguration {

        /**
         * Constructs a new PersistentConfiguration.
         * @param [properties] Properties to set
         */
        constructor(properties?: PB.PersistentConfiguration.$Properties);

        /** Unknown fields preserved while decoding when enabled */
        $unknowns?: Uint8Array[];

        /** PersistentConfiguration version. */
        version: number;

        /** PersistentConfiguration motor. */
        motor?: (PB.MotorCalibration.$Properties|null);

        /** PersistentConfiguration strain. */
        strain?: (PB.StrainCalibration.$Properties|null);

        /**
         * Encodes the specified PersistentConfiguration message. Does not implicitly {@link PB.PersistentConfiguration.verify|verify} messages.
         * @param message PersistentConfiguration message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        static encode(message: PB.PersistentConfiguration.$Properties, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a PersistentConfiguration message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns {PB.PersistentConfiguration & PB.PersistentConfiguration.$Shape} PersistentConfiguration
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): PB.PersistentConfiguration & PB.PersistentConfiguration.$Shape;

        /**
         * Creates a PersistentConfiguration message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns PersistentConfiguration
         */
        static fromObject(object: { [k: string]: any }): PB.PersistentConfiguration;

        /**
         * Creates a plain object from a PersistentConfiguration message. Also converts values to other types if specified.
         * @param message PersistentConfiguration
         * @param [options] Conversion options
         * @returns Plain object
         */
        static toObject(message: PB.PersistentConfiguration, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this PersistentConfiguration to JSON.
         * @returns JSON object
         */
        toJSON(): { [k: string]: any };
    }

    namespace PersistentConfiguration {

        /** Properties of a PersistentConfiguration. */
        interface $Properties {

            /** PersistentConfiguration version */
            version?: (number|null);

            /** PersistentConfiguration motor */
            motor?: (PB.MotorCalibration.$Properties|null);

            /** PersistentConfiguration strain */
            strain?: (PB.StrainCalibration.$Properties|null);

            /** Unknown fields preserved while decoding when enabled */
            $unknowns?: Uint8Array[];
        }

        /** Shape of a PersistentConfiguration. */
        type $Shape = PB.PersistentConfiguration.$Properties;
    }

    /**
     * Properties of a MotorCalibration.
     * @deprecated Use PB.MotorCalibration.$Properties instead.
     */
    interface IMotorCalibration extends PB.MotorCalibration.$Properties {
    }

    /** Represents a MotorCalibration. */
    class MotorCalibration {

        /**
         * Constructs a new MotorCalibration.
         * @param [properties] Properties to set
         */
        constructor(properties?: PB.MotorCalibration.$Properties);

        /** Unknown fields preserved while decoding when enabled */
        $unknowns?: Uint8Array[];

        /** MotorCalibration calibrated. */
        calibrated: boolean;

        /** MotorCalibration zeroElectricalOffset. */
        zeroElectricalOffset: number;

        /** MotorCalibration directionCw. */
        directionCw: boolean;

        /** MotorCalibration polePairs. */
        polePairs: number;

        /**
         * Encodes the specified MotorCalibration message. Does not implicitly {@link PB.MotorCalibration.verify|verify} messages.
         * @param message MotorCalibration message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        static encode(message: PB.MotorCalibration.$Properties, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a MotorCalibration message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns {PB.MotorCalibration & PB.MotorCalibration.$Shape} MotorCalibration
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): PB.MotorCalibration & PB.MotorCalibration.$Shape;

        /**
         * Creates a MotorCalibration message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns MotorCalibration
         */
        static fromObject(object: { [k: string]: any }): PB.MotorCalibration;

        /**
         * Creates a plain object from a MotorCalibration message. Also converts values to other types if specified.
         * @param message MotorCalibration
         * @param [options] Conversion options
         * @returns Plain object
         */
        static toObject(message: PB.MotorCalibration, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this MotorCalibration to JSON.
         * @returns JSON object
         */
        toJSON(): { [k: string]: any };
    }

    namespace MotorCalibration {

        /** Properties of a MotorCalibration. */
        interface $Properties {

            /** MotorCalibration calibrated */
            calibrated?: (boolean|null);

            /** MotorCalibration zeroElectricalOffset */
            zeroElectricalOffset?: (number|null);

            /** MotorCalibration directionCw */
            directionCw?: (boolean|null);

            /** MotorCalibration polePairs */
            polePairs?: (number|null);

            /** Unknown fields preserved while decoding when enabled */
            $unknowns?: Uint8Array[];
        }

        /** Shape of a MotorCalibration. */
        type $Shape = PB.MotorCalibration.$Properties;
    }

    /**
     * Properties of a StrainCalibration.
     * @deprecated Use PB.StrainCalibration.$Properties instead.
     */
    interface IStrainCalibration extends PB.StrainCalibration.$Properties {
    }

    /** Represents a StrainCalibration. */
    class StrainCalibration {

        /**
         * Constructs a new StrainCalibration.
         * @param [properties] Properties to set
         */
        constructor(properties?: PB.StrainCalibration.$Properties);

        /** Unknown fields preserved while decoding when enabled */
        $unknowns?: Uint8Array[];

        /** StrainCalibration idleValue. */
        idleValue: number;

        /** StrainCalibration pressDelta. */
        pressDelta: number;

        /**
         * Encodes the specified StrainCalibration message. Does not implicitly {@link PB.StrainCalibration.verify|verify} messages.
         * @param message StrainCalibration message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        static encode(message: PB.StrainCalibration.$Properties, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a StrainCalibration message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns {PB.StrainCalibration & PB.StrainCalibration.$Shape} StrainCalibration
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): PB.StrainCalibration & PB.StrainCalibration.$Shape;

        /**
         * Creates a StrainCalibration message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns StrainCalibration
         */
        static fromObject(object: { [k: string]: any }): PB.StrainCalibration;

        /**
         * Creates a plain object from a StrainCalibration message. Also converts values to other types if specified.
         * @param message StrainCalibration
         * @param [options] Conversion options
         * @returns Plain object
         */
        static toObject(message: PB.StrainCalibration, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this StrainCalibration to JSON.
         * @returns JSON object
         */
        toJSON(): { [k: string]: any };
    }

    namespace StrainCalibration {

        /** Properties of a StrainCalibration. */
        interface $Properties {

            /** StrainCalibration idleValue */
            idleValue?: (number|null);

            /** StrainCalibration pressDelta */
            pressDelta?: (number|null);

            /** Unknown fields preserved while decoding when enabled */
            $unknowns?: Uint8Array[];
        }

        /** Shape of a StrainCalibration. */
        type $Shape = PB.StrainCalibration.$Properties;
    }
}
